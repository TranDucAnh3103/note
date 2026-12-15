import { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircle, X, Send, Bot, User, Trash2, CheckCircle2 } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { aiApi } from "@/api/ai";
import { cn } from "@/lib/utils";
import { ensureAuthenticated } from "@/store";
import {
  FOLDERS_QUERY_KEY,
  NOTES_QUERY_KEY,
  NOTE_STATS_QUERY_KEY,
  TAGS_QUERY_KEY,
} from "@/hooks";
import type { AiChatActionChip } from "@/types";
import ReactMarkdown from "react-markdown";

interface Message {
  id: string;
  role: "user" | "ai";
  content: string;
  actionsExecuted?: AiChatActionChip[];
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "ai",
  content:
    "Xin chào! Tôi là trợ lý AI MemoStack. Tôi có thể giúp gì cho bạn dựa trên các ghi chú của bạn?",
};

const MAX_CHAT_MESSAGES = 50;

export default function FloatingChat() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const appendMessages = (newItems: Message[]) => {
    setMessages((prev) => {
      const next = [...prev, ...newItems];
      if (next.length > MAX_CHAT_MESSAGES) {
        return [WELCOME_MESSAGE, ...next.slice(-(MAX_CHAT_MESSAGES - 1))];
      }
      return next;
    });
  };

  const handleSend = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;

    const userMessage: Message = {
      id: `${Date.now()}-u`,
      role: "user",
      content: trimmed,
    };

    appendMessages([userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      const history = messages
        .filter((m) => m.id !== "welcome")
        .slice(-6)
        .map((m) => ({
          role: (m.role === "ai" ? "assistant" : "user") as "user" | "assistant",
          content: m.content,
        }));
      const res = await aiApi.chat(trimmed, history);
      if (res?.success && res?.data?.response) {
        const actions = res.data.actionsExecuted || [];
        if (actions.length > 0) {
          queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
          queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
          queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
          queryClient.invalidateQueries({ queryKey: NOTE_STATS_QUERY_KEY });
        }
        appendMessages([
          {
            id: `${Date.now()}-a`,
            role: "ai",
            content: res.data.response,
            actionsExecuted: actions,
          },
        ]);
      } else {
        appendMessages([
          {
            id: `${Date.now()}-a`,
            role: "ai",
            content: "Không nhận được phản hồi từ trợ lý AI.",
          },
        ]);
      }
    } catch (error: any) {
      appendMessages([
        {
          id: `${Date.now()}-a`,
          role: "ai",
          content:
            error?.message || "Xin lỗi, đã xảy ra lỗi kết nối với AI.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Floating Button */}
      {!isOpen && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 md:bottom-6 md:right-6 z-40">
          <Button
            size="icon"
            aria-label="Mở trợ lý AI"
            onClick={() => {
              if (ensureAuthenticated("trò chuyện cùng trợ lý AI")) {
                setIsOpen(true);
              }
            }}
            className="h-12 w-12 md:h-14 md:w-14"
          >
            <MessageCircle className="h-6 w-6 text-white" />
          </Button>
        </div>
      )}

      {/* Chat Window */}
      {isOpen && (
        <section
          aria-label="Trợ lý AI MemoStack"
          className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-6 md:right-6 z-50 md:w-[390px] h-[min(70dvh,500px)] md:h-[520px] flex flex-col bg-card border-2 border-[var(--animal-border)] rounded-[24px] shadow-[var(--animal-shadow-lg)] overflow-hidden gpu-panel animate-animal-zoom-in"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[var(--animal-primary)] text-white select-none">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <h3 className="font-bold text-base">Trợ lý AI</h3>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Xóa lịch sử trò chuyện"
                onClick={() => setMessages([WELCOME_MESSAGE])}
                className="text-white hover:bg-white/20"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Đóng cửa sổ trò chuyện"
                onClick={() => setIsOpen(false)}
                className="text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 bg-[var(--animal-bg)]/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-2.5 max-w-[88%]",
                  msg.role === "user" ? "ml-auto flex-row-reverse" : "",
                )}
              >
                <div
                  className={cn(
                    "flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center border",
                    msg.role === "user"
                      ? "bg-[var(--animal-primary)] text-white border-transparent"
                      : "bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] border-[var(--animal-primary)]/20",
                  )}
                >
                  {msg.role === "user" ? (
                    <User className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>
                <div
                  className={cn(
                    "px-3.5 py-2.5 rounded-[18px] text-sm break-words min-w-0",
                    msg.role === "user"
                      ? "bg-[var(--animal-primary)] text-white rounded-tr-[6px]"
                      : "bg-card border-[1.5px] border-[var(--animal-border-subtle)] text-[var(--animal-text-body)] rounded-tl-[6px] prose prose-sm dark:prose-invert max-w-none",
                  )}
                >
                  {msg.role === "ai" ? (
                    <div className="space-y-2">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                      {msg.actionsExecuted && msg.actionsExecuted.length > 0 && (
                        <div className="pt-1.5 border-t border-[var(--animal-border-subtle)] flex flex-wrap gap-1.5">
                          {msg.actionsExecuted.map((act, idx) => (
                            <span
                              key={`${act.tool}-${idx}`}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--animal-primary-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                            >
                              <CheckCircle2 className="h-3 w-3 shrink-0" />
                              {act.summary}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-2.5 max-w-[85%]">
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-[var(--animal-primary-bg)] text-[var(--animal-primary)] flex items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="px-4 py-3 rounded-[18px] bg-card border-[1.5px] border-[var(--animal-border-subtle)] rounded-tl-[6px] flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-[var(--animal-primary)] animate-pulse" />
                  <div className="w-2 h-2 rounded-full bg-[var(--animal-primary)] animate-pulse [animation-delay:0.25s]" />
                  <div className="w-2 h-2 rounded-full bg-[var(--animal-primary)] animate-pulse [animation-delay:0.5s]" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-3 bg-card border-t-[1.5px] border-[var(--animal-border-subtle)]">
            <div className="flex gap-2 items-center">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Hỏi về ghi chú của bạn..."
                aria-label="Nhập câu hỏi cho AI"
                className="flex-1"
                disabled={isLoading}
              />
              <Button
                size="icon"
                aria-label="Gửi tin nhắn"
                onClick={handleSend}
                disabled={isLoading || !inputValue.trim()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
