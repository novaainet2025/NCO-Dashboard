/**
 * Task Master AI 협업 페이지
 * 모든 AI와 NCO Dashboard 기능을 테스트하고 협업하는 페이지
 */

import React from 'react';
import { useTranslation } from '@/lib/i18n';
import { TaskMasterDashboard } from '@/components/task-management';
import type { TaskMasterReport } from '@/lib/task-master';

const TaskMasterAIPage: React.FC = () => {
  const handleComplete = (report: TaskMasterReport) => {
    // [REMOVED] console.log('Task Master 완료:', report);

    // 보고서를 localStorage에 저장
    localStorage.setItem('taskMasterReport', JSON.stringify(report));

    // 성공률에 따른 알림
    if (report.summary.successRate >= 0.9) {
      // [REMOVED] console.log('모든 테스트가 성공적으로 완료되었습니다!');
    } else if (report.summary.successRate >= 0.7) {
      // [REMOVED] console.log('대부분의 테스트가 완료되었습니다. 일부 항목을 확인해주세요.');
    } else {
      // [REMOVED] console.log('여러 테스트에서 문제가 발견되었습니다. 상세 보고서를 확인해주세요.');
    }
  };

  return (
    <div className="h-screen w-full">
      <TaskMasterDashboard onComplete={handleComplete} />
    </div>
  );
};

export default TaskMasterAIPage;
