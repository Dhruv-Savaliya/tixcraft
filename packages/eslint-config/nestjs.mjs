import globals from 'globals';
import tseslint from 'typescript-eslint';
import { baseConfig } from './base.mjs';

export function createNestjsConfig(tsconfigRootDir) {
  return tseslint.config(...baseConfig, {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      parserOptions: {
        tsconfigRootDir,
      },
    },
  });
}
