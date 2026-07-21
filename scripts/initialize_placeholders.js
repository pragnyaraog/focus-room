const fs = require('fs');
const path = require('path');

const appDir = path.join(__dirname, '../app');

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach((file) => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(filePath));
        } else {
            results.push(filePath);
        }
    });
    return results;
}

const files = walk(appDir);

files.forEach((file) => {
    if (file.endsWith('.js') || file.endsWith('.jsx')) {
        const filename = path.basename(file);
        if (filename.startsWith('page') || filename.startsWith('layout')) {
            const rel = path.relative(appDir, file);
            const skipList = [
                'layout.jsx',
                'layout.js',
                'page.jsx',
                'page.js',
                path.join('(auth)', 'layout.jsx'),
                path.join('(auth)', 'layout.js'),
                path.join('(auth)', 'login', 'page.jsx'),
                path.join('(auth)', 'login', 'page.js'),
                path.join('(auth)', 'signup', 'page.jsx'),
                path.join('(auth)', 'signup', 'page.js'),
                path.join('(dashboard)', 'layout.jsx'),
                path.join('(dashboard)', 'layout.js'),
                path.join('(dashboard)', 'dashboard', 'page.jsx'),
                path.join('(dashboard)', 'dashboard', 'page.js'),
                path.join('(marketing)', 'page.jsx'),
                path.join('(marketing)', 'page.js')
            ];

            if (skipList.includes(rel)) {
                return;
            }

            const content = getBoilerplate(file, filename);
            fs.writeFileSync(file, content, 'utf8');
            console.log(`Re-initialized file: ${rel}`);
        }
    }
});

function getBoilerplate(filePath, filename) {
    const relativePath = path.relative(appDir, filePath);

    if (filename.startsWith('layout')) {
        return `import React from "react";\n\nexport default function Layout({ children }) {\n  return <>{children}</>;\n}\n`;
    }

    if (filename.startsWith('page')) {
        const pathParts = relativePath.split(path.sep);
        pathParts.pop();

        const cleanParts = pathParts
            .map(p => {
                const item = p.replace(/[()]/g, '').replace(/\[.*\]/g, 'Id');
                return item.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
            })
            .filter(p => p.length > 0);

        const name = cleanParts.length > 0
            ? cleanParts.join('') + 'Page'
            : 'Page';

        return `import React from "react";\n\nexport default function ${name}() {\n  return (\n    <div className="p-6 bg-surface border border-white/8 rounded-card-lg animate-in fade-in-50 duration-200">\n      <h2 className="text-xl font-bold text-white mb-2 font-sans">${name.replace('Page', '')}</h2>\n      <p className="text-sm text-text-body">Placeholder content for ${name.replace('Page', '')} view.</p>\n    </div>\n  );\n}\n`;
    }

    return `// Placeholder for ${filename}\nexport default function Default() { return null; }\n`;
}