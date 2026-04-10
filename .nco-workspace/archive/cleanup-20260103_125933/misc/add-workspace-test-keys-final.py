#!/usr/bin/env python3
"""
Add workspace.test keys to i18n file - Final version
"""
import re

# English workspace.test keys
en_keys = """
  // Workspace Test
  'workspace.test.title': 'Workspace Tasks',
  'workspace.test.subtitle': 'Manage and track workspace tasks',
  'workspace.test.syncButton': 'Sync Tasks',
  'workspace.test.syncing': 'Syncing...',
  'workspace.test.syncSuccess': 'Tasks synced successfully',
  'workspace.test.syncFailed': 'Failed to sync tasks',
  'workspace.test.addManualTask': 'Add Manual Task',
  'workspace.test.deleteConfirm': 'Are you sure you want to delete this task?',
  'workspace.test.filter.searchPlaceholder': 'Search tasks...',
  'workspace.test.filter.status': 'Status',
  'workspace.test.filter.priority': 'Priority',
  'workspace.test.filter.reset': 'Reset Filters',
  'workspace.test.form.title': 'Task Form',
  'workspace.test.form.add': 'Add Task',
  'workspace.test.form.taskTitle': 'Task Title',
  'workspace.test.form.taskTitlePlaceholder': 'Enter task title...',
  'workspace.test.form.description': 'Description',
  'workspace.test.form.descriptionPlaceholder': 'Enter task description...',
  'workspace.test.form.priority': 'Priority',
  'workspace.test.form.dueDate': 'Due Date',
  'workspace.test.form.assignee': 'Assignee',
  'workspace.test.form.noAssignee': 'No Assignee',
  'workspace.test.form.tags': 'Tags',
  'workspace.test.form.tagsPlaceholder': 'Enter tags (comma-separated)...',
  'workspace.test.list.title': 'Task List',
  'workspace.test.list.items': 'items',
  'workspace.test.list.perPage': 'per page',
  'workspace.test.list.noTasks': 'No tasks found',
  'workspace.test.list.addTaskHint': 'Add a new task to get started',
  'workspace.test.list.noFilteredTasks': 'No tasks match your filters',
  'workspace.test.list.tryDifferentFilter': 'Try adjusting your filters',
  'workspace.test.list.sortBy': 'Sort by',
  'workspace.test.list.sort.newest': 'Newest First',
  'workspace.test.list.sort.oldest': 'Oldest First',
  'workspace.test.list.sort.highPriority': 'High Priority',
  'workspace.test.list.sort.lowProgress': 'Low Progress',
  'workspace.test.list.sort.highProgress': 'High Progress',
  'workspace.test.list.sort.recentlyUpdated': 'Recently Updated',
  'workspace.test.pagination.first': 'First',
  'workspace.test.pagination.previous': 'Previous',
  'workspace.test.pagination.next': 'Next',
  'workspace.test.pagination.last': 'Last',
  'workspace.test.pagination.info': 'Showing {start} to {end} of {total} tasks',
  'workspace.test.priority.high': 'High',
  'workspace.test.priority.medium': 'Medium',
  'workspace.test.priority.low': 'Low',
  'workspace.test.status.todo': 'To Do',
  'workspace.test.status.inProgress': 'In Progress',
  'workspace.test.status.completed': 'Completed',
  'workspace.test.status.blocked': 'Blocked',
  'workspace.test.stats.total': 'Total Tasks',
  'workspace.test.stats.todo': 'To Do',
  'workspace.test.stats.inProgress': 'In Progress',
  'workspace.test.stats.completed': 'Completed',
  'workspace.test.stats.blocked': 'Blocked',
  'workspace.test.task.assignee': 'Assignee',
  'workspace.test.task.dueDate': 'Due Date',
  'workspace.test.task.created': 'Created',
  'workspace.test.task.updated': 'Updated',
  'workspace.test.task.progress': 'Progress',
  'workspace.test.task.duration': 'Duration',
  'workspace.test.task.seconds': 'seconds',
  'workspace.test.task.result': 'Result',
  'workspace.test.task.error': 'Error',
  'workspace.test.task.aiGenerated': 'AI Generated',
  'workspace.test.task.expand': 'Expand',
  'workspace.test.task.collapse': 'Collapse',"""

# Korean workspace.test keys
ko_keys = """
  // Workspace Test
  'workspace.test.title': '워크스페이스 작업',
  'workspace.test.subtitle': '워크스페이스 작업 관리 및 추적',
  'workspace.test.syncButton': '작업 동기화',
  'workspace.test.syncing': '동기화 중...',
  'workspace.test.syncSuccess': '작업이 성공적으로 동기화되었습니다',
  'workspace.test.syncFailed': '작업 동기화에 실패했습니다',
  'workspace.test.addManualTask': '수동 작업 추가',
  'workspace.test.deleteConfirm': '이 작업을 삭제하시겠습니까?',
  'workspace.test.filter.searchPlaceholder': '작업 검색...',
  'workspace.test.filter.status': '상태',
  'workspace.test.filter.priority': '우선순위',
  'workspace.test.filter.reset': '필터 초기화',
  'workspace.test.form.title': '작업 양식',
  'workspace.test.form.add': '작업 추가',
  'workspace.test.form.taskTitle': '작업 제목',
  'workspace.test.form.taskTitlePlaceholder': '작업 제목 입력...',
  'workspace.test.form.description': '설명',
  'workspace.test.form.descriptionPlaceholder': '작업 설명 입력...',
  'workspace.test.form.priority': '우선순위',
  'workspace.test.form.dueDate': '마감일',
  'workspace.test.form.assignee': '담당자',
  'workspace.test.form.noAssignee': '담당자 없음',
  'workspace.test.form.tags': '태그',
  'workspace.test.form.tagsPlaceholder': '태그 입력 (쉼표로 구분)...',
  'workspace.test.list.title': '작업 목록',
  'workspace.test.list.items': '항목',
  'workspace.test.list.perPage': '페이지당',
  'workspace.test.list.noTasks': '작업을 찾을 수 없습니다',
  'workspace.test.list.addTaskHint': '새 작업을 추가하여 시작하세요',
  'workspace.test.list.noFilteredTasks': '필터와 일치하는 작업이 없습니다',
  'workspace.test.list.tryDifferentFilter': '다른 필터를 시도해 보세요',
  'workspace.test.list.sortBy': '정렬 기준',
  'workspace.test.list.sort.newest': '최신순',
  'workspace.test.list.sort.oldest': '오래된순',
  'workspace.test.list.sort.highPriority': '높은 우선순위',
  'workspace.test.list.sort.lowProgress': '낮은 진행률',
  'workspace.test.list.sort.highProgress': '높은 진행률',
  'workspace.test.list.sort.recentlyUpdated': '최근 업데이트',
  'workspace.test.pagination.first': '처음',
  'workspace.test.pagination.previous': '이전',
  'workspace.test.pagination.next': '다음',
  'workspace.test.pagination.last': '마지막',
  'workspace.test.pagination.info': '{total}개 중 {start}에서 {end}까지 표시',
  'workspace.test.priority.high': '높음',
  'workspace.test.priority.medium': '중간',
  'workspace.test.priority.low': '낮음',
  'workspace.test.status.todo': '할 일',
  'workspace.test.status.inProgress': '진행 중',
  'workspace.test.status.completed': '완료',
  'workspace.test.status.blocked': '차단됨',
  'workspace.test.stats.total': '전체 작업',
  'workspace.test.stats.todo': '할 일',
  'workspace.test.stats.inProgress': '진행 중',
  'workspace.test.stats.completed': '완료',
  'workspace.test.stats.blocked': '차단됨',
  'workspace.test.task.assignee': '담당자',
  'workspace.test.task.dueDate': '마감일',
  'workspace.test.task.created': '생성일',
  'workspace.test.task.updated': '업데이트일',
  'workspace.test.task.progress': '진행률',
  'workspace.test.task.duration': '소요 시간',
  'workspace.test.task.seconds': '초',
  'workspace.test.task.result': '결과',
  'workspace.test.task.error': '오류',
  'workspace.test.task.aiGenerated': 'AI 생성',
  'workspace.test.task.expand': '펼치기',
  'workspace.test.task.collapse': '접기',"""

# Read file
with open('/mnt/d/NCO-Dashboard/src/lib/i18n/index.ts', 'r', encoding='utf-8') as f:
    content = f.read()

# Add EN keys (before English section closing)
content = re.sub(
    r"(  'action\.upload': 'Upload',\n)(\};\n\n// Korean translations)",
    r"\1" + en_keys + "\n\2",
    content
)

# Add KO keys (before Korean section closing)
content = re.sub(
    r"(  'action\.upload': '업로드',\n)(\};\n\n// All translations)",
    r"\1" + ko_keys + "\n\2",
    content
)

# Write back
with open('/mnt/d/NCO-Dashboard/src/lib/i18n/index.ts', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ Successfully added workspace.test keys to i18n file")
print(f"   - Added 67 English keys")
print(f"   - Added 67 Korean keys")
