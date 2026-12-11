import * as ts from 'typescript';
import type { CanonicalDifference, ComparisonType } from '@/types';

interface CodeItem {
  name: string;
  node: ts.Node;
  line: number;
}

interface CodeParse {
  source: ts.SourceFile;
  errors: string[];
}

function parseCode(content: string, type: 'javascript' | 'typescript', side: string): CodeParse {
  const source = ts.createSourceFile(
    `${side}.${type === 'typescript' ? 'ts' : 'js'}`,
    content,
    ts.ScriptTarget.Latest,
    true,
    type === 'typescript' ? ts.ScriptKind.TSX : ts.ScriptKind.JSX,
  );
  const parseDiagnostics = (source as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics;
  const errors = parseDiagnostics.map(diagnostic => {
    const location = diagnostic.start === undefined
      ? ''
      : ` at line ${source.getLineAndCharacterOfPosition(diagnostic.start).line + 1}`;
    return `${side}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}${location}`;
  });
  return { source, errors };
}

function lineOf(source: ts.SourceFile, node: ts.Node): number {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}

function declarationName(node: ts.Node): string | undefined {
  if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isMethodDeclaration(node))
    && node.name && ts.isIdentifier(node.name)) {
    return node.name.text;
  }
  return undefined;
}

function extractFunctions(source: ts.SourceFile): Map<string, CodeItem> {
  const items = new Map<string, CodeItem>();
  const add = (name: string, node: ts.Node) => items.set(name, { name, node, line: lineOf(source, node) });

  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement)) {
      add(declarationName(statement) ?? `anonymous@${lineOf(source, statement)}`, statement);
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (declaration.name && ts.isIdentifier(declaration.name) && declaration.initializer
          && (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))) {
          add(declaration.name.text, declaration.initializer);
        }
      }
    }
  }
  return items;
}

function extractClasses(source: ts.SourceFile): Map<string, CodeItem> {
  const items = new Map<string, CodeItem>();
  for (const statement of source.statements) {
    if (ts.isClassDeclaration(statement)) {
      const name = declarationName(statement) ?? `anonymous@${lineOf(source, statement)}`;
      items.set(name, { name, node: statement, line: lineOf(source, statement) });
    }
  }
  return items;
}

function signatureOf(node: ts.Node): string {
  if (!ts.isFunctionLike(node)) return '';
  return `${node.typeParameters?.map(parameter => parameter.getText()).join(',') ?? ''}(${node.parameters.map(parameter => parameter.getText()).join(',')})${node.type?.getText() ?? ''}`;
}

function parametersOf(node: ts.Node): string[] {
  return ts.isFunctionLike(node)
    ? node.parameters.map(parameter => parameter.name.getText())
    : [];
}

function importStatements(source: ts.SourceFile): string[] {
  return source.statements.filter(ts.isImportDeclaration).map(node => node.getText(source));
}

function getName(node: ts.Node): string | undefined {
  if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node)) {
    return node.name.text;
  }
  if (ts.isModuleDeclaration(node)) return node.name.getText();
  return undefined;
}

function extractOtherStatements(source: ts.SourceFile): Map<string, CodeItem> {
  const items = new Map<string, CodeItem>();
  for (const statement of source.statements) {
    if (
      ts.isImportDeclaration(statement) ||
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement)
    ) continue;

    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue;
        if (declaration.initializer && (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer))) continue;
        const name = declaration.name.text;
        items.set(`variable:${name}`, {
          name,
          node: declaration,
          line: lineOf(source, declaration),
        });
      }
      continue;
    }

    const name = getName(statement);
    const key = `${ts.SyntaxKind[statement.kind]}:${name ?? lineOf(source, statement)}`;
    items.set(key, { name: name ?? key, node: statement, line: lineOf(source, statement) });
  }
  return items;
}

function methodsOf(item: CodeItem, source: ts.SourceFile): Map<string, CodeItem> {
  const methods = new Map<string, CodeItem>();
  if (!ts.isClassDeclaration(item.node)) return methods;
  for (const member of item.node.members) {
    if (!ts.isMethodDeclaration(member)) continue;
    const name = declarationName(member) ?? member.name.getText(source);
    methods.set(name, { name, node: member, line: lineOf(source, member) });
  }
  return methods;
}

function addDifference(
  differences: CanonicalDifference[],
  type: CanonicalDifference['type'],
  path: string,
  left?: CodeItem,
  right?: CodeItem,
): void {
  differences.push({
    id: `diff-${differences.length + 1}`,
    type,
    path,
    leftLine: left?.line,
    rightLine: right?.line,
    originalValue: left?.node.getText(),
    modifiedValue: right?.node.getText(),
  });
}

export interface CodeComparisonResult {
  differences: CanonicalDifference[];
  errors: string[];
  warnings: string[];
  metadata: Record<string, unknown>;
}

export function compareCode(
  type: 'javascript' | 'typescript',
  leftText: string,
  rightText: string,
): CodeComparisonResult {
  const leftParsed = parseCode(leftText, type, 'Original');
  const rightParsed = parseCode(rightText, type, 'Modified');
  const errors = [...leftParsed.errors, ...rightParsed.errors];
  if (errors.length) {
    return { differences: [], errors, warnings: [], metadata: {} };
  }

  const differences: CanonicalDifference[] = [];
  const leftFunctions = extractFunctions(leftParsed.source);
  const rightFunctions = extractFunctions(rightParsed.source);
  for (const [name, left] of leftFunctions) {
    const right = rightFunctions.get(name);
    if (!right) {
      addDifference(differences, 'function-remove', `Function ${name}`, left);
      continue;
    }
    const leftParameters = parametersOf(left.node);
    const rightParameters = parametersOf(right.node);
    for (const parameter of leftParameters) {
      if (!rightParameters.includes(parameter)) {
        differences.push({
          id: `diff-${differences.length + 1}`,
          type: 'parameter-remove',
          path: `Function ${name} → Parameter ${parameter}`,
          leftLine: left.line,
          rightLine: right.line,
          originalValue: parameter,
        });
      }
    }
    for (const parameter of rightParameters) {
      if (!leftParameters.includes(parameter)) {
        differences.push({
          id: `diff-${differences.length + 1}`,
          type: 'parameter-add',
          path: `Function ${name} → Parameter ${parameter}`,
          leftLine: left.line,
          rightLine: right.line,
          modifiedValue: parameter,
        });
      }
    }
    if (signatureOf(left.node) !== signatureOf(right.node)) {
      addDifference(differences, 'signature-change', `Function ${name} signature`, left, right);
    } else if (left.node.getText() !== right.node.getText()) {
      addDifference(differences, 'function-change', `Function ${name}`, left, right);
    }
  }
  for (const [name, right] of rightFunctions) {
    if (!leftFunctions.has(name)) addDifference(differences, 'function-add', `Function ${name}`, undefined, right);
  }

  const leftClasses = extractClasses(leftParsed.source);
  const rightClasses = extractClasses(rightParsed.source);
  for (const [name, left] of leftClasses) {
    const right = rightClasses.get(name);
    if (!right) {
      addDifference(differences, 'class-remove', `Class ${name}`, left);
      continue;
    }
    const leftMethods = methodsOf(left, leftParsed.source);
    const rightMethods = methodsOf(right, rightParsed.source);
    for (const [methodName, method] of leftMethods) {
      const modified = rightMethods.get(methodName);
      if (!modified) addDifference(differences, 'method-remove', `Class ${name} → Method ${methodName}`, method);
      else {
        const methodPath = `Class ${name} → Method ${methodName}`;
        if (signatureOf(method.node) !== signatureOf(modified.node)) {
          addDifference(differences, 'signature-change', `${methodPath} signature`, method, modified);
          const previousParameters = parametersOf(method.node);
          const nextParameters = parametersOf(modified.node);
          for (const parameter of previousParameters) {
            if (!nextParameters.includes(parameter)) {
              differences.push({
                id: `diff-${differences.length + 1}`,
                type: 'parameter-remove',
                path: `${methodPath} → Parameter ${parameter}`,
                leftLine: method.line,
                rightLine: modified.line,
                originalValue: parameter,
              });
            }
          }
          for (const parameter of nextParameters) {
            if (!previousParameters.includes(parameter)) {
              differences.push({
                id: `diff-${differences.length + 1}`,
                type: 'parameter-add',
                path: `${methodPath} → Parameter ${parameter}`,
                leftLine: method.line,
                rightLine: modified.line,
                modifiedValue: parameter,
              });
            }
          }
        }
        if (method.node.getText() !== modified.node.getText()) {
          addDifference(differences, 'method-change', methodPath, method, modified);
        }
      }
    }
    for (const [methodName, method] of rightMethods) {
      if (!leftMethods.has(methodName)) {
        addDifference(differences, 'method-add', `Class ${name} → Method ${methodName}`, undefined, method);
      }
    }
    if (left.node.getText() !== right.node.getText()) {
      addDifference(differences, 'class-change', `Class ${name}`, left, right);
    }
  }
  for (const [name, right] of rightClasses) {
    if (!leftClasses.has(name)) addDifference(differences, 'class-add', `Class ${name}`, undefined, right);
  }

  const leftImports = importStatements(leftParsed.source);
  const rightImports = importStatements(rightParsed.source);
  if (JSON.stringify(leftImports) !== JSON.stringify(rightImports)) {
    differences.push({
      id: `diff-${differences.length + 1}`,
      type: 'import-change',
      path: 'Imports',
      originalValue: leftImports,
      modifiedValue: rightImports,
    });
  }

  const leftOtherStatements = extractOtherStatements(leftParsed.source);
  const rightOtherStatements = extractOtherStatements(rightParsed.source);
  for (const [key, left] of leftOtherStatements) {
    const right = rightOtherStatements.get(key);
    if (!right) addDifference(differences, 'syntax-remove', `Statement ${left.name}`, left);
    else if (left.node.getText() !== right.node.getText()) {
      addDifference(differences, 'syntax-change', `Statement ${left.name}`, left, right);
    }
  }
  for (const [key, right] of rightOtherStatements) {
    if (!leftOtherStatements.has(key)) addDifference(differences, 'syntax-add', `Statement ${right.name}`, undefined, right);
  }

  return {
    differences,
    errors: [],
    warnings: ['AST-based syntax structure comparison only; this does not evaluate runtime or semantic behavior.'],
    metadata: {
      leftFunctions: leftFunctions.size,
      rightFunctions: rightFunctions.size,
      leftClasses: leftClasses.size,
      rightClasses: rightClasses.size,
    },
  };
}

export function isCodeComparisonType(value: string): value is Extract<ComparisonType, 'javascript' | 'typescript'> {
  return value === 'javascript' || value === 'typescript';
}
