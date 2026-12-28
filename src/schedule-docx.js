import mammoth from 'mammoth/mammoth.browser.js';
export async function readWordTables(arrayBuffer){
  const [html,text]=await Promise.all([
    mammoth.convertToHtml({arrayBuffer}),
    mammoth.extractRawText({arrayBuffer})
  ]);
  const doc=new DOMParser().parseFromString(html.value,'text/html');
  const tables=[...doc.querySelectorAll('table')].map(table=>[...table.rows].map(row=>
    [...row.cells].map(cell=>cell.textContent.trim())));
  return {tables,text:text.value,warnings:html.messages.map(m=>m.message)};
}
