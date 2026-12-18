import { MarketingWebsite } from '@/components/MarketingWebsite';
import { ToolDirectory } from '@/components/ToolDirectory';
import { IS_CAPACITOR_APP } from '@/lib/app-routes';

export default function HomePage() {
  return IS_CAPACITOR_APP ? <ToolDirectory /> : <MarketingWebsite />;
}
