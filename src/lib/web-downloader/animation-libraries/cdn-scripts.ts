/**
import { Library } from 'lucide-react';

 * NCO Animation Library Suite - CDN Scripts
 * 외부 라이브러리 CDN URL 정의
 */

export interface CdnLibrary {
  name: string;
  version: string;
  url: string;
  integrity?: string;
  crossorigin?: string;
}

/**
 * jQuery CDN
 */
export const JQUERY: CdnLibrary = {
  name: 'jQuery',
  version: '3.7.1',
  url: 'https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js',
};

/**
 * GSAP Core + Plugins
 */
export const GSAP_VERSION = '3.12.5';

export const GSAP_PLUGINS: CdnLibrary[] = [
  {
    name: 'GSAP Core',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/gsap.min.js`,
  },
  {
    name: 'ScrollTrigger',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/ScrollTrigger.min.js`,
  },
  {
    name: 'ScrollToPlugin',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/ScrollToPlugin.min.js`,
  },
  {
    name: 'Flip',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/Flip.min.js`,
  },
  {
    name: 'Observer',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/Observer.min.js`,
  },
  {
    name: 'Draggable',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/Draggable.min.js`,
  },
  {
    name: 'MotionPathPlugin',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/MotionPathPlugin.min.js`,
  },
  {
    name: 'TextPlugin',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/TextPlugin.min.js`,
  },
  {
    name: 'CustomEase',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/CustomEase.min.js`,
  },
  {
    name: 'EasePack',
    version: GSAP_VERSION,
    url: `https://cdnjs.cloudflare.com/ajax/libs/gsap/${GSAP_VERSION}/EasePack.min.js`,
  },
];

/**
 * Lottie Animation Library
 */
export const LOTTIE: CdnLibrary = {
  name: 'Lottie',
  version: '5.12.2',
  url: 'https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js',
};

/**
 * Webflow Scripts
 */
export const WEBFLOW_JQUERY: CdnLibrary = {
  name: 'Webflow jQuery',
  version: '3.5.1',
  url: 'https://d3e54v103j8qbb.cloudfront.net/js/jquery-3.5.1.min.dc5e7f18c8.js?site=generic',
  integrity: 'sha256-9/aliU8dGd2tb6OSsuzixeV4y/faTqgFtohetphbbj0=',
  crossorigin: 'anonymous',
};

export const WEBFLOW_JS: CdnLibrary = {
  name: 'Webflow.js',
  version: 'latest',
  url: 'https://cdn.prod.website-files.com/js/webflow.js',
};

/**
 * Generate CDN script tags
 */
export function generateCdnScriptTags(): string {
  const scripts: string[] = [];

  // jQuery
  scripts.push(`<script src="${JQUERY.url}"></script>`);

  // GSAP + Plugins
  GSAP_PLUGINS.forEach((plugin) => {
    scripts.push(`<script src="${plugin.url}"></script>`);
  });

  // Lottie
  scripts.push(`<script src="${LOTTIE.url}"></script>`);

  // Webflow
  scripts.push(
    `<script src="${WEBFLOW_JQUERY.url}" type="text/javascript" integrity="${WEBFLOW_JQUERY.integrity}" crossorigin="${WEBFLOW_JQUERY.crossorigin}"></script>`
  );
  scripts.push(`<script src="${WEBFLOW_JS.url}" type="text/javascript"></script>`);

  return scripts.join('\n');
}

/**
 * Get all library info for documentation
 */
export function getAllLibraries(): CdnLibrary[] {
  return [JQUERY, ...GSAP_PLUGINS, LOTTIE, WEBFLOW_JQUERY, WEBFLOW_JS];
}
