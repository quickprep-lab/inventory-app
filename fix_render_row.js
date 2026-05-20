import fs from 'node:fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/renderRow=\{\(([^,]+), i\) =>/g, "renderRow={($1, i, style) =>");
code = code.replace(/<TR key=\{([^}]+)\} i=\{i\}>/g, "<TR key={$1} i={i} style={style}>");

fs.writeFileSync('src/App.tsx', code);
