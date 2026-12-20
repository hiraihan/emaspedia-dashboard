import type { SiteCustomization } from '../../data/siteCustomization';
import type {
  HeroContentConfig,
  MediaPreset,
  SiteSettings,
} from '../../types/dashboard';

export interface CmsEditorProps {
  draft: SiteCustomization;
  update: (mutator: (draft: SiteCustomization) => SiteCustomization) => void;
  resetSection: (path: string) => void;
  mediaPresets: MediaPreset[];
  siteSettings: SiteSettings;
  heroContent: HeroContentConfig;
}
