/**
 * Rate Limit Analytics Page
 *
 * Full-page view of rate limit analytics
 * Can be integrated into the monitoring page or used standalone
 *
 * @module pages/RateLimitAnalyticsPage
 */

import { RateLimitAnalytics } from '@/components/ai/RateLimitAnalytics';

export function RateLimitAnalyticsPage() {
  return (
    <div className="container mx-auto p-6">
      <RateLimitAnalytics />
    </div>
  );
}

export default RateLimitAnalyticsPage;
