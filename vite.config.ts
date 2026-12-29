import { defineConfig } from 'vite';

// 相対パスで出力し、GitHub Pages などのサブディレクトリにもそのまま置けるようにする
export default defineConfig({ base: './' });
