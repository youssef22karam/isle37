// Types only: the fish engine's sources are written against three.js. At run time `../three` is three.js
// beside this file (the isle engine); nothing of the three package reaches the bundle.
export * from 'three';
export { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
