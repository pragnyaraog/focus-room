import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import React, { Children, createElement, isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cn } from '../../../lib/utils.js';

const require = createRequire(import.meta.url);
const { transformSync } = require('next/dist/build/swc');

function loadComponent(source, dependencies) {
  const filename = new URL(source, import.meta.url);
  const { code } = transformSync(readFileSync(filename, 'utf8'), {
    filename: filename.pathname,
    jsc: { parser: { syntax: 'ecmascript', jsx: true } },
    module: { type: 'commonjs' },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(
    (name) => dependencies[name] ?? require(name), module, module.exports,
  );
  return module.exports;
}

function findChild(element, predicate) {
  if (!isValidElement(element)) return undefined;
  if (predicate(element)) return element;
  return Children.toArray(element.props.children).map((child) => findChild(child, predicate)).find(Boolean);
}

test('the profile logout item routes its native button click to signOut once', () => {
  const dropdown = loadComponent('../../../components/ui/dropdown-menu/index.jsx', { '@/lib/utils': { cn } });
  let calls = 0;
  let pending = false;
  let error = '';
  const { default: UserMenu } = loadComponent('../../../components/navigation/UserMenu.jsx', {
    'next/navigation': { useRouter: () => ({}) },
    '@/context/AuthContext': { useAuth: () => ({ profile: null }) },
    '@/components/ui/dropdown-menu': dropdown,
    '@/components/auth/SignOutForm': { useSignOut: () => ({ signOut: () => { calls++; }, pending, error }) },
  });

  function renderLogoutButton() {
    function Probe() {
      const menu = UserMenu();
      const labels = ['Log out', 'Signing out…'];
      const item = findChild(menu, (element) => element.type === dropdown.DropdownMenuItem &&
        findChild(element, (child) => child.type === 'span' && labels.includes(child.props.children)));
      assert.ok(item, 'Expected a profile sign-out item');
      assert.equal(item.props.closeOnClick, false, 'The menu must stay open for feedback');
      if (error) assert.ok(findChild(menu, (element) => element.props.role === 'alert' && element.props.children === error));
      const button = dropdown.DropdownMenuItem(item.props);
      assert.equal(button.type, 'button');
      assert.equal(button.props.type, 'button');
      assert.equal(button.props.disabled, pending);
      if (!pending) button.props.onClick({ preventDefault() {}, stopPropagation() {} });
      return button;
    }
    return renderToStaticMarkup(createElement(dropdown.DropdownMenu, null, createElement(Probe)));
  }

  renderLogoutButton();
  assert.equal(calls, 1);
  pending = true;
  assert.match(renderLogoutButton(), /disabled=""/);
  assert.equal(calls, 1);
  pending = false;
  error = 'Could not confirm sign-out.';
  renderLogoutButton();
  assert.equal(calls, 2);
});
