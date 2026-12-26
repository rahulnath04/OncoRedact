const esc=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n','&#10;');
export const layout=pages=>pages.map(p=>'<pre>'+esc(p)+'</pre>').join('<hr>');
export function fromMarkdown(md){
 if(!md.startsWith('<pre>')||!md.endsWith('</pre>')||/[\n\r]/.test(md))throw new Error('Markdown conversion failed.');
 return md.slice(5,-6).split('</pre><hr><pre>').map(p=>p.replaceAll('&#10;','\n').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&'));
}
export const continuous=pages=>esc(pages.join('  ').replace(/[ \t]*\n[\n \t]*/g,' ').trim()).replace(/[\\[\]!*#|~$^{}\x60]/g,c=>'&#'+c.charCodeAt(0)+';').replace(/&lt;([A-Z_]+_\d+|Organisation_\d+|DOCTOR_REGN_NUMBER)&gt;/g,'<$1>');
