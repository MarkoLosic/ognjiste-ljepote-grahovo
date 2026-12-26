import { useEffect } from "react";
import { cyrillic, useLanguage } from "@/lib/language";

const attributes = ["placeholder", "alt", "title", "aria-label"];
// Visitor-entered text and names of languages are marked with translate="no".
const excluded = 'script, style, textarea, code, [translate="no"], .leaflet-control-attribution';

/** Shows all Latin text on the page in Cyrillic, including content from the database. */
export function CyrillicText() {
  const { language } = useLanguage();

  useEffect(() => {
    if (language !== "sr") return;
    const changes = new Map<Node, Map<string, { original: string; converted: string }>>();

    function convert(node: Node, name: string, original: string, write: (value: string) => void) {
      const converted = cyrillic(original);
      if (converted === original) return;
      if (!changes.has(node)) changes.set(node, new Map());
      changes.get(node)!.set(name, { original, converted });
      write(converted);
    }
    function convertText(node: Text) {
      const parent = node.parentElement;
      if (!parent || parent.closest(excluded)) return;
      // An option without a value submits its visible text, so keep the original value.
      if (parent instanceof HTMLOptionElement && !parent.hasAttribute("value")) parent.value = parent.text;
      convert(node, "", node.data, (value) => (node.data = value));
    }
    function convertAttribute(element: Element, name: string) {
      const value = element.getAttribute(name);
      if (value && !element.closest('[translate="no"], .leaflet-control-attribution'))
        convert(element, name, value, (next) => element.setAttribute(name, next));
    }
    function convertTree(root: Node) {
      if (root instanceof Text) return convertText(root);
      if (!(root instanceof Element)) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let node: Node | null = root; node; node = walker.nextNode()) {
        if (node instanceof Text) convertText(node);
        else for (const name of attributes) convertAttribute(node as Element, name);
      }
    }

    convertTree(document.body);
    // React updates and dialogs arrive later. Converted text has nothing left to convert, so this cannot loop.
    const observer = new MutationObserver((records) => {
      for (const { type, target, attributeName, addedNodes, removedNodes } of records) {
        if (type === "characterData") convertText(target as Text);
        else if (type === "attributes") convertAttribute(target as Element, attributeName!);
        else {
          addedNodes.forEach(convertTree);
          if (removedNodes.length) for (const node of changes.keys()) if (!node.isConnected) changes.delete(node);
        }
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: attributes,
    });

    return () => {
      observer.disconnect();
      // Restore only what React has not already replaced.
      for (const [node, values] of changes)
        for (const [name, { original, converted }] of values) {
          if (node instanceof Text) {
            if (node.data === converted) node.data = original;
          } else if (node instanceof Element && node.getAttribute(name) === converted) {
            node.setAttribute(name, original);
          }
        }
    };
  }, [language]);

  return null;
}
