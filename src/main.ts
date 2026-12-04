import { createPinia } from 'pinia';

import { listenForWindowClose } from '@/actions/world';
import App from '@/App.vue';
import { listenNativeMenuCommands } from '@/menus';
import { useWorldStore } from '@/stores/world';

import '@/styles/globals.css';

const app = createApp(App);
app.use(createPinia());
app.mount('#app');

await Promise.all([listenForWindowClose(), listenNativeMenuCommands()]);
await useWorldStore().initWorld();
