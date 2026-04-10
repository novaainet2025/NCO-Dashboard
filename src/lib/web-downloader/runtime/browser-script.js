
window.extractPageStructureInBrowser = function() {
  function mapTagToComponentType(tagName) {
    const tag = tagName.toLowerCase();
    if (tag === 'nav') return 'nav';
    if (tag === 'button') return 'button';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return 'input';
    if (tag === 'img') return 'image';
    if (tag === 'h1' || tag === 'h2' || tag === 'h3') return 'hero';
    if (tag === 'p' || tag === 'span' || tag === 'div') return 'text';
    if (tag === 'article' || tag === 'section' || tag === 'aside') return 'card';
    if (tag === 'ul' || tag === 'ol') return 'list';
    if (tag === 'li') return 'item';
    if (tag === 'footer') return 'footer';
    if (tag === 'header' || tag === 'main' || tag === 'div') return 'container';
    return 'generic';
  }

  function extractImportantStyles(element) {
    const computed = window.getComputedStyle(element);
    const important = {};
    
    const properties = [
      'color', 'background-color', 'border-color',
      'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
      'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
      'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      'border', 'border-width', 'border-style', 'border-radius',
      'position', 'top', 'right', 'bottom', 'left', 'z-index',
      'width', 'height', 'max-width', 'max-height',
      'opacity', 'box-shadow', 'text-shadow', 'text-decoration', 'text-align', 'overflow', 'cursor',
      'display', 'flex-direction', 'justify-content', 'align-items', 'gap', 'grid-template-columns'
    ];
    
    for (const prop of properties) {
      const value = computed.getPropertyValue(prop);
      if (!value || value === 'none' || value === '0px' || value === 'auto' || value === 'normal' || value === 'static') {
        continue;
      }
      if (prop.includes('color') && (value === 'rgb(0, 0, 0)' || value === 'rgba(0, 0, 0, 0)')) continue;
      if (prop === 'font-size' && value === '16px') continue;
      if (prop === 'font-weight' && value === '400') continue;
      
      important[prop] = value;
    }
    return important;
  }

  function extractLayout(element) {
    const computed = window.getComputedStyle(element);
    const layout = { display: computed.display || 'block' };
    
    if (computed.display.includes('flex')) {
      layout.flexDirection = computed.flexDirection;
      layout.justifyContent = computed.justifyContent;
      layout.alignItems = computed.alignItems;
      layout.gap = computed.gap;
    }
    if (computed.display.includes('grid')) {
      layout.gridTemplateColumns = computed.gridTemplateColumns;
    }
    if (computed.position !== 'static') {
      layout.position = computed.position;
    }
    if (computed.zIndex !== 'auto') {
      layout.zIndex = computed.zIndex;
    }
    return layout;
  }

  function extractBoxModel(element) {
    const rect = element.getBoundingClientRect();
    const computed = window.getComputedStyle(element);
    const parse = (v) => parseFloat(v) || 0;
    
    return {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      margin: {
        top: parse(computed.marginTop),
        right: parse(computed.marginRight),
        bottom: parse(computed.marginBottom),
        left: parse(computed.marginLeft),
      },
      padding: {
        top: parse(computed.paddingTop),
        right: parse(computed.paddingRight),
        bottom: parse(computed.paddingBottom),
        left: parse(computed.paddingLeft),
      },
    };
  }

  function extractProps(element) {
    const tagName = element.tagName.toLowerCase();
    const text = element.childNodes.length === 1 && element.childNodes[0].nodeType === Node.TEXT_NODE
      ? element.textContent?.trim().slice(0, 200) || undefined
      : undefined;
    
    const attributes = {};
    for (const attr of Array.from(element.attributes)) {
      if (attr.value.length > 500) continue;
      if (attr.name.startsWith('data-') || ['id', 'title', 'placeholder', 'aria-label', 'role', 'type', 'name'].includes(attr.name)) {
        attributes[attr.name] = attr.value;
      }
    }
    
    const src = element.getAttribute('src') || undefined;
    const href = element.href || element.getAttribute('href') || undefined;
    const alt = element.getAttribute('alt') || undefined;
    const classes = element.className && typeof element.className === 'string' ? element.className.split(' ').filter(Boolean) : [];
    
    return { tagName, text, src, href, alt, attributes, classes };
  }

  function generateElementId(element, index) {
    return element.id || `${element.tagName.toLowerCase()}-${index}`;
  }

  function traverseDOM(root, parentId = null, startIndex = 0) {
    const nodes = [];
    let index = startIndex;
    
    const children = Array.from(root.children).filter((child) => {
      const computed = window.getComputedStyle(child);
      const rect = child.getBoundingClientRect();
      if (computed.display === 'none' || computed.visibility === 'hidden' || computed.opacity === '0' || (rect.width === 0 && rect.height === 0)) return false;
      if (['script', 'style', 'noscript', 'link', 'meta', 'head', 'iframe', 'svg', 'path'].includes(child.tagName.toLowerCase())) return false;
      return true;
    });
    
    for (const element of children) {
      const elementId = generateElementId(element, index);
      
      let type = 'generic';
      const tag = element.tagName.toLowerCase();
      
      if ((tag === 'h1' || tag === 'h2') && window.getComputedStyle(element).fontSize !== '16px') type = 'hero';
      else if (tag === 'nav') type = 'nav';
      else if (tag === 'button') type = 'button';
      else if (tag === 'input' || tag === 'textarea' || tag === 'select') type = 'input';
      else if (tag === 'img') type = 'image';
      else if (tag === 'p' || tag === 'span') type = element.children.length === 0 ? 'text' : 'container';
      else if (tag === 'article' || tag === 'section' || tag === 'aside') type = 'card';
      else if (tag === 'ul' || tag === 'ol') type = 'list';
      else if (tag === 'li') type = 'item';
      else if (tag === 'footer') type = 'footer';
      else if (tag === 'div' || tag === 'header' || tag === 'main') type = 'container';
      
      const node = {
        id: elementId,
        type,
        parentId,
        childrenIds: [],
        styles: {
          computed: extractImportantStyles(element),
          boxModel: extractBoxModel(element),
          layout: extractLayout(element),
        },
        props: extractProps(element),
        states: { default: {} },
        animations: [],
      };
      
      nodes.push(node);
      index++;
      
      const childResult = traverseDOM(element, elementId, index);
      node.childrenIds = childResult.nodes.map(n => n.id);
      nodes.push(...childResult.nodes);
      index = childResult.nextIndex;
    }
    
    return { nodes, nextIndex: index };
  }

  const root = document.body || document.documentElement;
  return traverseDOM(root).nodes;
};
