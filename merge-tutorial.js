import { copyGameCheckpoint, K, STATE } from './engine.js?v=d4005d7d67';

export const TUTORIAL_SEED = 5;
export const TUTORIAL_ROUNDS = 8;

const opening = [
  { coord: K(5, 2), title: 'Поставь Брокера', text: 'Шар активирует челов на пути.' },
  { coord: K(3, 2), title: 'Собери комбо', text: 'Два Грабителя и ×1,4.' },
  { coord: K(6, 2), title: 'Заполни силуэт' },
  { title: 'Нажми «Пуск»', text: 'Красное число — сколько осталось до квоты.' },
];

const roundLessons = {
  1: ['Добери квоту', 'Белые шары — оставшиеся попытки.'],
  2: ['Проверь комбо', 'Наведи на клетку до выстрела.'],
  3: ['Сыграй под домики', 'Поле остаётся на следующий раунд.'],
  4: ['Прочитай правило', 'Проверь способности челов в очереди.'],
  5: ['Оцени остаток квоты', 'Реши, нужен ли ещё мерж.'],
  6: ['Проверь вклад челов', 'Наведи на них после крутки.'],
  7: ['Ищи двойной мерж', 'Один выстрел может изменить несколько клеток.'],
  8: ['Прочитай новое правило', 'Сверь очередь и число шаров.'],
};

const shopLessons = {
  3: ['Настрой Зал', 'Первое удаление бесплатно. Обновить паки — 2 билета.'],
  4: ['Подготовься к спецраунду'],
  5: ['Подбери пак под артефакт'],
  6: ['Ищи пак под рецепт', 'Метки покажут челов на поле и в Зале.'],
  7: ['Вложи билеты в билд', 'Сравни новый пак и прокачку домика.'],
  8: ['Подготовься к спецраунду'],
};

export class MergeTutorial {
  skipped = false;
  checkpoint = null;
  retry = null;

  openingStep(game) {
    if (this.skipped || game.roundNumber !== 0 || game.ballUsed !== 0 || game.state !== STATE.Building) return null;
    return opening[game.maxBullets - game.bullets] ?? null;
  }

  observe(game) {
    if (game.roundNumber >= TUTORIAL_ROUNDS) {
      this.checkpoint = null;
      this.retry = null;
      return;
    }
    if (game.deferred.length || game.timers.length) return;
    const first = game.roundNumber === 0 && game.state === STATE.Building && !this.checkpoint;
    const shop = game.state === STATE.Shopping && this.checkpoint?.roundNumber !== game.roundNumber;
    if (first || shop) this.checkpoint = copyGameCheckpoint(game);
  }

  canRetry(game) {
    return game.state === STATE.Defeat && game.roundNumber < TUTORIAL_ROUNDS && this.checkpoint?.roundNumber === game.roundNumber;
  }

  restore(game) {
    if (!this.canRetry(game)) return null;
    this.retry = { round: game.roundNumber, reason: game.endReason };
    return copyGameCheckpoint(this.checkpoint);
  }

  lesson(game, view) {
    const retry = this.retry;
    if (retry?.round === game.roundNumber && view === (game.roundNumber ? 'shop' : 'field')) {
      return { title: game.roundNumber ? 'Вернулись в магазин' : 'Снова перед первой круткой',
        text: retry.reason,
        notice: true };
    }
    if (this.skipped || game.roundNumber < 0 || game.roundNumber > TUTORIAL_ROUNDS) return null;
    const round = game.roundNumber + 1;
    if (round === TUTORIAL_ROUNDS + 1) {
      return view === 'shop' ? { title: 'Обучение пройдено', text: 'Продолжай забег.', notice: true } : null;
    }
    if (view === 'house') return { title: 'Выбери домик', text: round === 1 ? 'Деньги сверх квоты дают опыт.' : null, focus: 'house' };
    if (view === 'relic') return { title: 'Выбери артефакт', focus: 'relic' };
    if (view === 'progress') return { title: game.state === STATE.Bumper ? 'Нажми «Дальше»' : 'Открой магазин', focus: 'next' };
    if (view === 'shop' && round === 2) {
      return !game.packsBought && game.shopPacks.some(pack => game.canBuyPack(pack))
        ? { title: 'Возьми бесплатный пак', text: 'Все челы из пака попадут в Зал.', focus: 'packs' }
        : { title: 'Начни раунд', focus: 'next' };
    }
    if (view === 'shop' && round === 4) {
      const improved = [...game.v25.houses.values()].some(house => house.houseLevel > this.checkpoint?.v25.houses.get(house.id)?.houseLevel);
      const affordable = game.shopPackHouses.items.some(stock => game.houseOffer(stock).cost <= game.tickets);
      if (!improved && affordable) return { title: 'Улучши домик', focus: 'upgrade' };
    }
    const guided = this.openingStep(game);
    if (view === 'field' && guided) return guided;
    const [title, text] = (view === 'shop' ? shopLessons : roundLessons)[round];
    return { title, text };
  }
}
