#!/usr/bin/env node
// React unmounts the whole tree when a component renders a different number of
// hooks than the previous render, which leaves a black screen. That happens when
// a hook sits below a conditional return, so this gate fails the build on it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const HOOK = /^use[A-Z]\w*$/;
const COMPONENT = /^[A-Z]/;

const walk = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith('.tsx') ? [path] : [];
  });

const containsReturn = (node) => {
  if (ts.isReturnStatement(node)) return true;
  if (ts.isFunctionLike(node)) return false;
  return node.getChildren().some(containsReturn);
};

const hookCalls = (node, found) => {
  if (ts.isCallExpression(node) && HOOK.test(node.expression.getText())) found.push(node);
  if (!ts.isFunctionLike(node)) {
    node.forEachChild((child) => {
      hookCalls(child, found);
    });
  }
  return found;
};

const report = [];

const checkBody = (body, label, file, source) => {
  let conditional = false;
  for (const statement of body.statements) {
    if (conditional) {
      for (const call of hookCalls(statement, [])) {
        const { line } = ts.getLineAndCharacterOfPosition(source, call.getStart());
        report.push(`${file}:${line + 1}: ${label} calls ${call.expression.getText()} after a conditional return`);
      }
    }
    const branches = [statement.thenStatement, statement.elseStatement].filter(Boolean);
    if (ts.isIfStatement(statement) && branches.some(containsReturn)) conditional = true;
    if (ts.isBlock(statement)) checkBody(statement, label, file, source);
  }
};

for (const file of walk('src')) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
      const declared = node.name?.getText() ?? (ts.isVariableDeclaration(node.parent) ? node.parent.name.getText() : '');
      if (node.body && ts.isBlock(node.body) && (COMPONENT.test(declared) || HOOK.test(declared))) {
        checkBody(node.body, declared || 'component', file, source);
      }
    }
    node.forEachChild((child) => {
      visit(child);
    });
  };
  visit(source);
}

if (report.length) {
  for (const line of report) console.error(line);
  console.error(`\n${report.length} hook(s) would render conditionally and blank the screen`);
  process.exit(1);
}
console.log('hook order is stable in every component');
