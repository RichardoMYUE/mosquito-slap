// 推荐流：刷到就能玩，整局都在这里，只用单击。
export const createScene = stage => ({ name: 'feed', tap: (x, y) => stage.tap(x, y), update: dt => stage.update(dt) });
