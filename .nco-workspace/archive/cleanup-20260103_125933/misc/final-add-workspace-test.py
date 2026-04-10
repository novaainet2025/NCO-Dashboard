#!/usr/bin/env python3
import re

ko_workspace_test_keys = """  'workspace.test.addManualTask': '수동 작업 추가',
  'workspace.test.deleteConfirm': '이 작업을 삭제하시겠습니까?',
  'workspace.test.filter.priority': '우선순위',
  'workspace.test.filter.reset': '필터 초기화',
  'workspace.test.filter.searchPlaceholder': '작업 검색...',
  'workspace.test.filter.status': '상태',
  'workspace.test.form.add': '작업 추가',
  'workspace.test.form.assignee': '담당자',
  'workspace.test.form.description': '설명',
  'workspace.test.form.descriptionPlaceholder': '작업 설명 입력...',
  'workspace.test.form.dueDate': '마감일',
  'workspace.test.form.noAssignee': '담당자 없음',
  'workspace.test.form.priority': '우선순위',
  'workspace.test.form.tags': '태그',
  'workspace.test.form.tagsPlaceholder': '태그 입력 (쉼표로 구분)...',
  'workspace.test.form.taskTitle': '작업 제목',
  'workspace.test.form.taskTitlePlaceholder': '작업 제목 입력...',
  'workspace.test.form.title': '작업 양식',
  'workspace.test.list.addTaskHint': '새 작업을 추가하여 시작하세요',
  'workspace.test.list.items': '항목',
  'workspace.test.list.noFilteredTasks': '필터와 일치하는 작업이 없습니다',
  'workspace.test.list.noTasks': '작업을 찾을 수 없습니다',
  'workspace.test.list.perPage': '페이지당',
  'workspace.test.list.sort.highPriority': '높은 우선순위',
  'workspace.test.list.sort.highProgress': '높은 진행률',
  'workspace.test.list.sort.lowProgress': '낮은 진행률',
  'workspace.test.list.sort.newest': '최신순',
  'workspace.test.list.sort.oldest': '오래된순',
  'workspace.test.list.sort.recentlyUpdated': '최근 업데이트',
  'workspace.test.list.sortBy': '정렬 기준',
  'workspace.test.list.title': '작업 목록',
  'workspace.test.list.tryDifferentFilter': '다른 필터를 시도해 보세요',
  'workspace.test.pagination.first': '처음',
  'workspace.test.pagination.info': '{total}개 중 {start}에서 {end}까지 표시',
  'workspace.test.pagination.last': '마지막',
  'workspace.test.pagination.next': '다음',
  'workspace.test.pagination.previous': '이전',
  'workspace.test.priority.high': '높음',
  'workspace.test.priority.low': '낮음',
  'workspace.test.priority.medium': '중간',
  'workspace.test.stats.blocked': '차단됨',
  'workspace.test.stats.completed': '완료',
  'workspace.test.stats.inProgress': '진행 중',
  'workspace.test.stats.todo': '할 일',
  'workspace.test.stats.total': '전체 작업',
  'workspace.test.status.blocked': '차단됨',
  'workspace.test.status.completed': '완료',
  'workspace.test.status.inProgress': '진행 중',
  'workspace.test.status.todo': '할 일',
  'workspace.test.subtitle': '워크스페이스 작업 관리 및 추적',
  'workspace.test.syncButton': '작업 동기화',
  'workspace.test.syncFailed': '작업 동기화에 실패했습니다',
  'workspace.test.syncSuccess': '작업이 성공적으로 동기화되었습니다',
  'workspace.test.syncing': '동기화 중...',
  'workspace.test.task.aiGenerated': 'AI 생성',
  'workspace.test.task.assignee': '담당자',
  'workspace.test.task.collapse': '접기',
  'workspace.test.task.created': '생성일',
  'workspace.test.task.dueDate': '마감일',
  'workspace.test.task.duration': '소요 시간',
  'workspace.test.task.error': '오류',
  'workspace.test.task.expand': '펼치기',
  'workspace.test.task.progress': '진행률',
  'workspace.test.task.result': '결과',
  'workspace.test.task.seconds': '초',
  'workspace.test.task.updated': '업데이트일',
  'workspace.test.title': '워크스페이스 작업',"""

# Read file
with open('/mnt/d/NCO-Dashboard/src/lib/i18n/index.ts', 'r') as f:
    lines = f.readlines()

# Find Korean section end
insert_line = None
for i, line in enumerate(lines):
    if 'workspace.files.title' in line and lines[i+1].strip() == '};':
        insert_line = i + 1
        break

if insert_line is None:
    print("ERROR: Could not find insertion point")
    exit(1)

# Insert the keys
new_lines = lines[:insert_line]
new_lines.append('\n  // Workspace Test\n')
new_lines.append(ko_workspace_test_keys + '\n')
new_lines.extend(lines[insert_line:])

# Write back atomically
import tempfile, os
with tempfile.NamedTemporaryFile(mode='w', delete=False, dir='/mnt/d/NCO-Dashboard/src/lib/i18n') as tmp:
    tmp.writelines(new_lines)
    tmp_path = tmp.name

os.replace(tmp_path, '/mnt/d/NCO-Dashboard/src/lib/i18n/index.ts')

print("✅ Successfully added 67 Korean workspace.test keys")
