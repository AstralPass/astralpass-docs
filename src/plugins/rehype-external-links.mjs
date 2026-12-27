// @ts-check
/**
 * Opens links that leave the docs in a new tab, and tells screen readers so. Their dashed underline
 * is set in the stylesheet, on `a[target='_blank']`.
 */
export function rehypeExternalLinks(/** @type {{ site: string }} */ { site }) {
	const { host } = new URL(site);
	const visit = (/** @type {any} */ node) => {
		const href = node.tagName === 'a' ? String(node.properties?.href ?? '') : '';
		if (/^(https?:)?\/\//i.test(href) && new URL(href, site).host !== host) {
			node.properties.target = '_blank';
			node.properties.rel = ['noopener'];
			node.children.push({
				type: 'element',
				tagName: 'span',
				properties: { className: ['sr-only'], 'data-pagefind-ignore': '' },
				children: [{ type: 'text', value: ' (opens in a new tab)' }],
			});
		}
		node.children?.forEach(visit);
	};
	return visit;
}
