// 详情页：从别处直接打开时也能玩同一局。舞台是同一个，进度接着走。
export const createScene = stage => ({ name: 'detail', tap: (x, y) => stage.tap(x, y), update: dt => stage.update(dt) });
