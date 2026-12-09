const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_CHUNK_SIZE,
  normalizeVietnamese,
  canonicalTitleKey,
  clusterSimilarTitles,
  buildChunksForNotes,
  sortItemsList,
} = require('../src/services/chunkService');

test('normalizeVietnamese and canonicalTitleKey strip diacritics, dates, and version suffixes', () => {
  assert.equal(normalizeVietnamese('Kế hoạch Học Tập Đợt 2'), 'ke hoach hoc tap dot 2');
  assert.equal(canonicalTitleKey('Ghi chú React Hooks (v2) - 2026-12-09'), 'ghi chu react hooks');
  assert.equal(canonicalTitleKey('Ghi chú React Hooks #3'), 'ghi chu react hooks');
});

test('clusterSimilarTitles groups notes with similar or versioned names', () => {
  const notes = [
    { _id: '1', title: 'Lịch học Kubernetes v1', content: 'A', tags: ['k8s'] },
    { _id: '2', title: 'Lịch học Kubernetes (v2) 2026-12-09', content: 'B', tags: ['k8s', 'devops'] },
    { _id: '3', title: 'Công thức nấu phở bò', content: 'C', tags: ['cooking'] },
  ];
  const clusters = clusterSimilarTitles(notes);
  assert.equal(clusters.length, 2);
  const k8sCluster = clusters.find((c) => c.items.length === 2);
  assert.ok(k8sCluster, 'expected Kubernetes notes clustered together');
});

test('buildChunksForNotes partitions folder, tag, and similar-title groups into 10-note chunks', () => {
  const folders = [{ _id: 'f1', name: 'Học tập' }];
  const uniqueTitles = [
    'Chi phí sinh hoạt tháng',
    'Danh sách sách cần đọc',
    'Kế hoạch du lịch Đà Lạt',
    'Công thức làm bánh mì',
    'Bảo dưỡng xe máy định kỳ',
    'Ý tưởng khởi nghiệp AI',
    'Lịch khám sức khỏe tổng quát',
    'Cài đặt Ubuntu trên Laptop cũ',
    'Review phim cuối tuần',
  ];
  const notes = [];
  for (let i = 1; i <= 12; i++) {
    notes.push({
      _id: `n${i}`,
      title: i <= 3 ? `Ôn thi Docker v${i}` : uniqueTitles[i - 4],
      content: `Nội dung chi tiết ghi chú ${i}`,
      folderId: 'f1',
      tags: ['Study', 'VPS'],
      updatedAt: new Date(2026, 11, i),
    });
  }

  const chunks = buildChunksForNotes('u1', notes, folders, DEFAULT_CHUNK_SIZE);
  const folderChunks = chunks.filter((c) => c.chunkType === 'folder' && c.groupKey === 'folder:f1');
  assert.equal(folderChunks.length, 2);
  assert.equal(folderChunks[0].chunkIndex, 1);
  assert.equal(folderChunks[0].noteCount, 10);
  assert.equal(folderChunks[0].isFull, true);
  assert.equal(folderChunks[1].chunkIndex, 2);
  assert.equal(folderChunks[1].noteCount, 2);
  assert.equal(folderChunks[1].isFull, false);

  const studyTagChunks = chunks.filter((c) => c.chunkType === 'tag' && c.groupKey === 'tag:study');
  assert.equal(studyTagChunks.length, 2);

  const mergeCandidates = chunks.filter((c) => c.chunkType === 'title_group' && c.isMergeCandidate);
  assert.equal(mergeCandidates.length, 1);
  assert.equal(mergeCandidates[0].totalGroupNotes, 3);
});

test('sortItemsList sorts Vietnamese titles and contentLength cleanly', () => {
  const items = [
    { title: 'Đề cương B', contentLength: 200 },
    { title: 'An toàn mạng', contentLength: 50 },
    { title: 'Cơ sở dữ liệu', contentLength: 500 },
  ];
  const byTitleAsc = sortItemsList(items, 'title', 'asc');
  assert.deepEqual(
    byTitleAsc.map((x) => x.title),
    ['An toàn mạng', 'Cơ sở dữ liệu', 'Đề cương B']
  );

  const byLenDesc = sortItemsList(items, 'contentLength', 'desc');
  assert.equal(byLenDesc[0].contentLength, 500);
});
