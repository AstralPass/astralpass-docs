// @ts-check
import { renderMermaidSVG } from 'beautiful-mermaid';

/**
 * Draws ```mermaid code blocks as SVG during the build, so that visitors download no scripts for
 * them. An invalid diagram fails the build. The colors are set in `src/styles/custom.css`.
 */
export function remarkMermaid() {
	return (/** @type {any} */ tree) => drawDiagrams(tree);
}

function drawDiagrams(/** @type {any} */ node) {
	node.children?.forEach((/** @type {any} */ child, /** @type {number} */ index) => {
		if (child.type === 'code' && child.lang === 'mermaid') {
			// The renderer's own styles would load a font and apply to every SVG on the page.
			const svg = renderMermaidSVG(child.value)
				.replace(/<style>[\s\S]*?<\/style>/, '')
				.replace(/(<svg[^>]*?) style="[^"]*"/, '$1');
			node.children[index] = { type: 'html', value: `<figure class="diagram">${svg}</figure>` };
		} else {
			drawDiagrams(child);
		}
	});
}
