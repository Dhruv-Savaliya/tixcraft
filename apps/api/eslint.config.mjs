import { createNestjsConfig } from '@tixcraft/eslint-config/nestjs';

export default [
  { ignores: ['dist/**', 'src/generated/**', 'coverage/**'] },
  ...createNestjsConfig(import.meta.dirname),
];
