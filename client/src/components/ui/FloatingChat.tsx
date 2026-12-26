import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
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
import type { AiChatActionChip, AiChatContext, AiChatProposal, AiNoteSource } from "@/types";
import { useAiChatStore } from "@/store/aiChatStore";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Message {
  id: string;
  role: "user" | "ai";
  content: string;
  actionsExecuted?: AiChatActionChip[];
  proposal?: AiChatProposal;
  actionStatus?: string;
  actionErrors?: string[];
  sources?: AiNoteSource[];
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "ai",
  content:
    "Bạn có thể hỏi tự do, hoặc chọn phạm vi ghi chú để nhận câu trả lời có nguồn.",
};

const MAX_CHAT_MESSAGES = 50;

const ACTION_LABELS = {
  create_note: "Tạo ghi chú",
  update_note: "Sửa ghi chú",
  delete_note: "Chuyển vào thùng rác",
  create_folder: "Tạo thư mục",
};

const FIELD_LABELS: Record<string, string> = {
  title: "Tiêu đề",
  content: "Nội dung mới",
  format: "Định dạng",
  language: "Ngôn ngữ",
  folderId: "Thư mục",
  tags: "Thẻ",
  isPinned: "Ghim",
  isArchived: "Lưu trữ",
  color: "Màu",
  order: "Thứ tự",
  name: "Tên thư mục",
  icon: "Biểu tượng",
};

export default function FloatingChat() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const routeNoteId = /^\/notes\/([a-f\d]{24})$/i.exec(pathname)?.[1];
  const launch = useAiChatStore((state) => state.request);
  const consumeLaunch = useAiChatStore((state) => state.consume);
  const [context, setContext] = useState<AiChatContext>({ scope: "free" });
  const [sendError, setSendError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const busyRef = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!launch || isLoading) return;
    consumeLaunch();
    if (!ensureAuthenticated("trò chuyện cùng trợ lý AI")) return;
    setContext(launch);
    setMessages([WELCOME_MESSAGE]);
    setInputValue("");
    setSendError("");
    setIsOpen(true);
  }, [launch, isLoading, consumeLaunch]);

  const switchScope = (scope: AiChatContext["scope"]) => {
    setContext(scope === "note" ? { scope, noteId: routeNoteId || context.noteId } : { scope });
    setMessages([WELCOME_MESSAGE]);
    setSendError("");
  };

  useEffect(() => {
    if (!isOpen) return;
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    if (!panel || !viewport) return;

    const syncViewport = () => {
      panel.style.setProperty("--chat-top", viewport.offsetTop + "px");
      panel.style.setProperty("--chat-height", viewport.height + "px");
      const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      panel.style.setProperty("--chat-bottom", bottom + "px");
    };
    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    window.addEventListener("resize", syncViewport);
    return () => {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
      window.removeEventListener("resize", syncViewport);
    };
  }, [isOpen]);

  useEffect(() => {
    const log = logRef.current;
    if (isOpen && log) log.scrollTop = log.scrollHeight;
  }, [messages, isOpen, isLoading]);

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
    if (!trimmed || busyRef.current) return;
    busyRef.current = true;
    setSendError("");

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
        .slice(-8)
        .map((m) => ({
          role: (m.role === "ai" ? "assistant" : "user") as "user" | "assistant",
          content: m.content,
        }));
      const res = await aiApi.chat(trimmed, history, context);
      if (res?.success && res?.data?.response) {
        appendMessages([
          {
            id: `${Date.now()}-a`,
            role: "ai",
            content: res.data.response,
            proposal: res.data.proposal,
            sources: res.data.sources,
          },
        ]);
      } else {
        throw new Error("Không nhận được phản hồi từ trợ lý AI.");
      }
    } catch (error) {
      setMessages((current) => current.filter((message) => message.id !== userMessage.id));
      setInputValue((current) => current || trimmed);
      setSendError(error instanceof Error ? error.message : "Đã xảy ra lỗi kết nối với AI.");
    } finally {
      busyRef.current = false;
      setIsLoading(false);
    }
  };

  const resolveProposal = async (message: Message, confirm: boolean) => {
    if (!message.proposal || busyRef.current) return;
    busyRef.current = true;
    setIsLoading(true);
    const updateMessage = (changes: Partial<Message>) =>
      setMessages((prev) =>
        prev.map((item) => item.id === message.id ? { ...item, ...changes } : item),
      );

    try {
      const result = await aiApi.confirmChatProposal(message.proposal.id, confirm);
      if (result.actionsExecuted?.length) {
        for (const queryKey of [NOTES_QUERY_KEY, FOLDERS_QUERY_KEY, TAGS_QUERY_KEY, NOTE_STATS_QUERY_KEY]) {
          void queryClient.invalidateQueries({ queryKey });
        }
      }
      updateMessage({
        proposal: undefined,
        actionStatus: result.cancelled ? "Đã hủy đề xuất." : "Kết quả thao tác",
        actionsExecuted: result.actionsExecuted,
        actionErrors: result.errors,
      });
    } catch (error) {
      updateMessage({
        actionErrors: [error instanceof Error ? error.message : "Không thể xử lý đề xuất. Vui lòng thử lại."],
      });
    } finally {
      busyRef.current = false;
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
                if (context.scope !== "free") {
                  switchScope("free");
                  setInputValue("");
                }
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
      {isOpen && createPortal(
        <section
          ref={panelRef}
          aria-label="Trợ lý AI MemoStack"
          className="fixed inset-x-0 top-[var(--chat-top,0px)] bottom-[var(--chat-bottom,0px)] md:inset-x-auto md:top-auto md:bottom-[calc(var(--chat-bottom,0px)+1.5rem)] md:right-6 z-50 md:w-[390px] md:h-[520px] md:max-h-[calc(var(--chat-height,100dvh)-3rem)] flex min-h-0 flex-col bg-card md:border-2 md:border-[var(--animal-border)] md:rounded-[24px] shadow-[var(--animal-shadow-lg)] overflow-hidden"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-[var(--animal-primary)] text-white select-none pb-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))] md:px-4 md:py-3">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <h3 className="font-bold text-base">Trợ lý AI</h3>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Xóa lịch sử trò chuyện"
                disabled={isLoading}
                onClick={() => setMessages([WELCOME_MESSAGE])}
                className="h-11 w-11 text-white hover:bg-white/20 md:h-8 md:w-8"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Đóng cửa sổ trò chuyện"
                onClick={() => setIsOpen(false)}
                className="h-11 w-11 text-white hover:bg-white/20 md:h-8 md:w-8"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div className="shrink-0 space-y-1 border-b px-3 py-2">
            <label className="flex items-center gap-2 text-sm">
              Phạm vi
              <select value={context.scope} disabled={isLoading}
                className="min-w-0 flex-1 rounded-lg border bg-background p-2"
                onChange={(event) => switchScope(event.currentTarget.value as AiChatContext["scope"])}>
                <option value="free">Hỏi tự do</option>
                <option value="note" disabled={!routeNoteId && !context.noteId}>Ghi chú này</option>
                <option value="library">Kho ghi chú</option>
              </select>
            </label>
            {context.selection && (
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <span className="min-w-0 flex-1 truncate">Đoạn chọn · {context.selection}</span>
                <button type="button" disabled={isLoading} className="shrink-0 underline"
                  onClick={() => {
                    setContext({ scope: "note", noteId: context.noteId });
                    setMessages([WELCOME_MESSAGE]);
                  }}>Bỏ đoạn chọn</button>
              </div>
            )}
          </div>

          {/* Messages Area */}
          <div
            ref={logRef}
            role="log"
            aria-label="Nội dung trò chuyện"
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain py-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] md:p-4 space-y-4 bg-[var(--animal-bg)]/60"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex min-w-0 gap-2",
                  msg.role === "user" && "ml-auto w-fit max-w-[90%] flex-row-reverse",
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
                    "px-3 py-2.5 rounded-[18px] text-sm min-w-0 [overflow-wrap:anywhere]",
                    msg.role === "user"
                      ? "bg-[var(--animal-primary)] text-white rounded-tr-[6px]"
                      : "bg-card border-[1.5px] border-[var(--animal-border-subtle)] text-[var(--animal-text-body)] rounded-tl-[6px] prose prose-sm dark:prose-invert max-w-none flex-1 [&_img]:max-w-full [&_img]:h-auto",
                  )}
                >
                  {msg.role === "ai" ? (
                    <div className="space-y-2">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          img: ({ alt }) => <span>{alt}</span>,
                          pre: ({ node: _node, ...props }) => (
                            <pre
                              {...props}
                              className={cn("max-w-full overflow-x-auto whitespace-pre rounded-lg bg-muted p-2 text-xs", props.className)}
                              tabIndex={0}
                              role="region"
                              aria-label="Khối mã"
                            />
                          ),
                          table: ({ node: _node, ...props }) => (
                            <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng trong câu trả lời">
                              <table {...props} className={cn("min-w-full [&_td]:px-2 [&_th]:px-2", props.className)} />
                            </div>
                          ),
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                      {Boolean(msg.sources?.length) && (
                        <ul className="not-prose space-y-2 border-t pt-2" aria-label="Nguồn ghi chú">
                          {msg.sources?.map((source) => (
                            <li key={source.id}>
                              <Link className="font-semibold underline" to={"/notes/" + source.id}
                                onClick={() => setIsOpen(false)}>{source.title}</Link>
                              {source.snippet && <p className="line-clamp-3 text-xs">{source.snippet}</p>}
                            </li>
                          ))}
                        </ul>
                      )}
                      {msg.proposal && (
                        <div className="not-prose space-y-2 border-t border-[var(--animal-border-subtle)] pt-2">
                          <ul className="space-y-2">
                            {msg.proposal.actions.map((action, index) => (
                              <li key={index} className="rounded-xl border border-[var(--animal-border-subtle)] p-2">
                                <p className="font-semibold">{ACTION_LABELS[action.tool]} · {action.title}</p>
                                {Object.keys(action.fields).length > 0 && (
                                  <details className="mt-1">
                                    <summary className="cursor-pointer py-2 font-medium">Xem chi tiết</summary>
                                    <dl className="space-y-2">
                                      {Object.entries(action.fields).map(([field, value]) => (
                                        <div key={field}>
                                          <dt className="font-semibold">{FIELD_LABELS[field]}</dt>
                                          {action.before && field in action.before && (
                                            <dd className="max-h-40 overflow-auto whitespace-pre-wrap text-muted-foreground">
                                              Trước · {String(action.before[field] ?? "Trống")}
                                            </dd>
                                          )}
                                          <dd className="max-h-48 overflow-auto whitespace-pre-wrap">
                                            {field === "folderId" ? action.folderName ?? "Không phân loại"
                                              : typeof value === "boolean" ? (value ? "Có" : "Không")
                                              : Array.isArray(value) ? value.join(", ") || "Trống"
                                              : String(value ?? "") || "Trống"}
                                          </dd>
                                        </div>
                                      ))}
                                    </dl>
                                  </details>
                                )}
                              </li>
                            ))}
                          </ul>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant={msg.proposal.actions.some(({ tool }) => tool === "delete_note") ? "destructive" : "default"}
                              disabled={isLoading}
                              onClick={() => void resolveProposal(msg, true)}
                            >
                              Xác nhận
                            </Button>
                            <Button type="button" variant="outline" disabled={isLoading} onClick={() => void resolveProposal(msg, false)}>
                              Hủy
                            </Button>
                          </div>
                        </div>
                      )}
                      {msg.actionStatus && <p className="font-semibold">{msg.actionStatus}</p>}
                      {msg.actionErrors?.map((error, index) => (
                        <p key={index} className="text-[var(--animal-error)]">{error}</p>
                      ))}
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
          </div>

          {/* Input Area */}
          {sendError && <p role="alert" className="shrink-0 px-3 py-2 text-sm text-destructive">{sendError}</p>}
          <div className="shrink-0 bg-card border-t-[1.5px] border-[var(--animal-border-subtle)] pt-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-3">
            <div className="flex gap-2 items-center">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Hỏi về ghi chú của bạn..."
                aria-label="Nhập câu hỏi cho AI"
                className="min-w-0 flex-1 text-base md:text-sm"
                readOnly={isLoading}
              />
              <Button
                size="icon"
                aria-label="Gửi tin nhắn"
                className="shrink-0"
                onClick={handleSend}
                disabled={isLoading || !inputValue.trim()}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>,
        document.body,
      )}
    </>
  );
}
