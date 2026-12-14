import React, { act } from 'react';
import { createRoot } from 'test-renderer';

import { APPEARANCE_KEY } from '@/lib/webAppearance';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test('follows the device, saves explicit choices and restores the saved choice on startup', async () => {
  const root = createRoot();
  const device = Object.assign(new EventTarget(), { matches: false });
  const browserEvents = new EventTarget();
  const storage = new Map<string, string>();
  const page = { documentElement: { dataset: {} }, getElementById: () => null,
    createElement: () => ({}), head: { appendChild: jest.fn() } };
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const savedDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: Object.assign(browserEvents, {
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: storage.set.bind(storage) },
    matchMedia: () => device,
  }) });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: page });

  try {
    const appearance = require('@/components/useColorScheme.web') as typeof import('@/components/useColorScheme.web');
    function Sample() {
      return React.createElement('ThemeSample', {
        scheme: appearance.useColorScheme(),
        preference: appearance.useAppearancePreference(),
      });
    }
    const sample = () => root.container.queryAll(node => node.type === 'ThemeSample')[0].props;
    await act(async () => { root.render(React.createElement(Sample)); });
    expect(sample()).toMatchObject({ scheme: 'light', preference: 'system' });

    await act(async () => {
      device.matches = true;
      device.dispatchEvent(new Event('change'));
    });
    expect(sample()).toMatchObject({ scheme: 'dark', preference: 'system' });

    await act(async () => { appearance.setAppearancePreference('light'); });
    expect(sample()).toMatchObject({ scheme: 'light', preference: 'light' });
    expect(storage.get(APPEARANCE_KEY)).toBe('light');
    expect(page.documentElement.dataset).toMatchObject({ weekflowAppearance: 'light' });

    delete (page.documentElement.dataset as Record<string, string>).weekflowAppearance;
    jest.isolateModules(() => {
      require('@/components/useColorScheme.web');
      expect(page.documentElement.dataset).toMatchObject({ weekflowAppearance: 'light' });
    });

    await act(async () => { appearance.setAppearancePreference('system'); });
    expect(sample()).toMatchObject({ scheme: 'dark', preference: 'system' });
  } finally {
    await act(async () => { root.unmount(); });
    if (savedWindow) Object.defineProperty(globalThis, 'window', savedWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (savedDocument) Object.defineProperty(globalThis, 'document', savedDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
