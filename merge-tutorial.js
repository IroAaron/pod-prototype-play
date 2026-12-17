import { copyGameCheckpoint, K, STATE } from './engine.js?v=81d310998f';

export const TUTORIAL_SEED = 11;
export const TUTORIAL_ROUNDS = 8;

const opening = [
  [
    { coord: K(4, 2), title: 'Выстрели сюда', text: 'Чел встанет на трек.' },
    { coord: K(6, 2), title: 'Поставь ещё одного' },
    { coord: K(8, 2), title: 'Заполни силуэт' },
    { title: 'Нажми «Пуск»', text: 'Шар активирует челов по пути.' },
  ],
  [
    { coord: K(9, 2), title: 'Собери комбо', text: 'Рядом с Брокером Лоббист станет Адвокатом.' },
    { coord: K(2, 2), title: 'Поставь Афериста' },
    { coord: K(3, 2), title: 'Усиль поле' },
    { title: 'Добери квоту', text: 'Комбо умножит доход за крутку.' },
  ],
];

const roundLessons = {
  2: { title: 'Попробуй сам', text: 'Наведи на клетку, чтобы проверить комбо.' },
  3: { title: 'Твой ход' },
  4: { title: 'Играй спецчелами', text: 'Прочитай правило над очередью.' },
};

export class MergeTutorial {
  experienceSeen = false;
  checkpoint = null;
  retry = null;

  openingStep(game) {
    if (game.roundNumber !== 0 || game.state !== STATE.Building) return null;
    return opening[game.ballUsed]?.[game.maxBullets - game.bullets] ?? null;
  }

  observe(game) {
    if (game.roundNumber === 1 && (game.state === STATE.Running ||
      (game.state === STATE.Building && (game.ballUsed || game.bullets < game.maxBullets)))) {
      this.experienceSeen = true;
    }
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
    if (game.roundNumber < 0 || game.roundNumber >= TUTORIAL_ROUNDS) return null;
    const round = game.roundNumber + 1;
    if (view === 'house' && round === 2) return { title: 'Выбери домик', text: 'Он усилит поле.', focus: 'house' };
    if (view === 'relic' && round === 4) return { title: 'Выбери артефакт', focus: 'relic' };
    if (view === 'progress' && round === 4 && game.state === STATE.Bumper) {
      return { title: 'Впереди спецраунд', text: 'В очереди будут спецчелы из отдельного Зала.', focus: 'next' };
    }
    if (view === 'shop' && round === 2) {
      return !game.packsBought && game.shopPacks.some(pack => game.canBuyPack(pack))
        ? { title: 'Возьми бесплатный пак', text: 'Все челы из пака попадут в Зал.', focus: 'packs' }
        : { title: 'Начни раунд', focus: 'next' };
    }
    if (view === 'shop' && (round === 3 || round === 4)) {
      const improved = [...game.v25.houses.values()].some(house => house.houseLevel > this.checkpoint?.v25.houses.get(house.id)?.houseLevel);
      const affordable = game.shopPackHouses.items.some(stock => game.houseOffer(stock).cost <= game.tickets);
      if (!improved && affordable) return { title: 'Улучши домик',
        text: round === 4 ? 'В спецраунде твой Зал сменит Зал раунда.' : null, focus: 'upgrade' };
      if (round === 4) return { title: 'Начни спецраунд', text: 'Домики остаются на поле.', focus: 'next' };
    }
    if (view !== 'field' || game.state !== STATE.Building) return null;
    if (round === 2 && !this.experienceSeen) {
      return { title: 'Банка опыта', text: 'Сюда идёт доход сверх квоты.', focus: 'experience', acknowledge: true };
    }
    return this.openingStep(game) ?? roundLessons[round] ?? null;
  }
}
