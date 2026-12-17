import { copyGameCheckpoint, K, STATE } from './engine.js?v=61d84b86f3';
import { availableComboParticipants } from './merge-availability.js?v=61d84b86f3';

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
    { coord: K(9, 4), title: 'Поставь Лоббиста' },
    { coord: K(2, 2), title: 'Поставь Афериста' },
    { coord: K(3, 2), title: 'Усиль поле' },
    { title: 'Добери квоту' },
  ],
];

const comboRound = [
  [
    { coord: K(2, 3), title: 'Собери комбо', text: 'Поставь Вора рядом с Аферистом.' },
    { coord: K(5, 2), title: 'Поставь Должника' },
    { coord: K(7, 2), title: 'Поставь Лоббиста рядом с Брокером' },
    { title: 'Нажми «Пуск»' },
  ],
  [
    { coord: K(9, 3), title: 'Поставь чела' },
    { coord: K(9, 2), title: 'Собери комбо', text: 'Лоббист рядом с Брокером станет Адвокатом.' },
    { coord: K(9, 5), title: 'Поставь Афериста' },
    { title: 'Закрой квоту с комбо' },
  ],
];

export class MergeTutorial {
  seen = new Set();
  checkpoint = null;
  retry = null;

  acknowledge(id) {
    this.seen.add(id);
  }

  quotaVisible(game) {
    return game.roundNumber > 0 || this.seen.has('income');
  }

  specialRuleNote(game) {
    if (game.state === STATE.Building && game.roundNumber === 3 && game.roundRules().length && !this.seen.has('specialRule')) {
      return { focus: 'specialRule', acknowledge: 'specialRule' };
    }
    return null;
  }

  fieldNote(game) {
    if (game.state !== STATE.Building) return null;
    if (game.roundNumber === 0 && game.ballUsed === 0 && game.bullets === game.maxBullets - 1 && !this.seen.has('hand')) {
      return { title: 'Рука — очередь выстрелов', text: 'Крупный портрет — следующий чел. Выстреленные остаются на треке.',
        focus: 'hand', acknowledge: 'hand' };
    }
    if (game.roundNumber === 0 && game.ballUsed === 1) {
      if (!this.quotaVisible(game)) {
        return { title: 'Доход копится весь раунд', focus: 'income', acknowledge: 'income', button: 'Дальше' };
      }
      if (!this.seen.has('quota')) {
        const { moneyScore, moneyQuota } = game.roulette;
        return { title: `Долг $${moneyQuota - moneyScore}`, text: 'Доведи счёт до $0, чтобы закрыть квоту.',
          focus: 'quota', acknowledge: 'quota' };
      }
      if (!this.seen.has('balls')) {
        return { title: 'Остался 1 шар', text: 'Один шар — одна попытка. Долг после последней — поражение.',
          focus: 'balls', acknowledge: 'balls' };
      }
    }
    if (game.roundNumber === 1) {
      if (game.ballUsed === 0 && game.bullets === game.maxBullets && this.retry?.round !== 1 && !this.seen.has('hall')) {
        return { title: 'Зал — твоя колода', text: 'Перед круткой из Зала в руку берутся до трёх челов. Невыстреленные вернутся в Зал при пуске.',
          focus: 'hall', acknowledge: 'hall' };
      }
      if (game.comboMultiplier > 1 && !this.seen.has('combo')) {
        return { title: 'Множитель комбо', text: 'Умножает доход этой крутки. После неё вернётся к ×1.',
          focus: 'combo', acknowledge: 'combo' };
      }
    }
    if (game.roundNumber === 2 && !this.seen.has('experience')) {
      return { title: 'Банка опыта', text: 'Сюда идёт доход сверх квоты.', focus: 'experience', acknowledge: 'experience' };
    }
    if (game.roundNumber === 3 && this.seen.has('specialRule') && !this.seen.has('specialAbility') &&
      game.tempDeckPacks && game.queueSrc === game.tempDeckPacks && game.data.text.descs[`${game.nextItem?.id}_desc`]) {
      return { title: 'Можно стрелять по занятым клеткам', focus: 'specialAbility', acknowledge: 'specialAbility' };
    }
    return null;
  }

  isGuidedShop(game) {
    return game.state === STATE.Shopping && game.roundNumber === 1 && this.retry?.round !== 1;
  }

  guidedPack(game) {
    if (!this.isGuidedShop(game) || game.packsBought) return null;
    return game.shopPacks.find(pack => pack.id === game.data.meta.engine.tutorialFirstPack && game.canBuyPack(pack)) ?? null;
  }

  deletionLesson(game) {
    if (game.state !== STATE.Shopping || game.roundNumber !== 4 || this.retry?.round === 4 ||
      game.deletionCost !== 0 || game.atDeckDeletionMinimum || game.awakeningChoice) return null;

    const counts = new Map();
    const countChel = (item, count = 1) => {
      if (item?.type !== 'Card' || item.settings.isBlocked || game.isSilhouette(item.id)) return;
      counts.set(item.id, (counts.get(item.id) ?? 0) + count);
    };
    for (const item of game.deckPacks.items) countChel(item, game.deckPacks.itemCount(item));
    for (const cell of game.roulette.cells.values()) if (cell.onRoad) countChel(cell.mainItem);
    if (game.queueSrc === game.deckPacks) {
      countChel(game.nextItem);
      for (const item of game.nextItems) countChel(item);
    }
    const participants = availableComboParticipants(game.data.replaceItems, counts);
    const target = game.deckPacks.items.filter(item => counts.has(item.id) && !participants.has(item.id))
      .sort((a, b) => a.moneyValue - b.moneyValue)[0];
    if (target) return { title: `Удали «${game.name(target.id)}»`, text: 'У этого чела пока нет партнёра для комбо.', focus: 'deletionCard', target };
    return { title: 'Выбери, кого удалить из Зала', focus: 'deletion' };
  }

  openingStep(game) {
    if (game.state !== STATE.Building) return null;
    const steps = game.roundNumber === 0 ? opening : game.roundNumber === 1 && this.retry?.round !== 1 ? comboRound : null;
    return steps?.[game.ballUsed]?.[game.maxBullets - game.bullets] ?? null;
  }

  observe(game) {
    if (game.roundNumber === 2 && (game.state === STATE.Running ||
      (game.state === STATE.Building && (game.ballUsed || game.bullets < game.maxBullets)))) {
      this.acknowledge('experience');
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
    if (retry?.round === game.roundNumber && view === 'shop') {
      return { title: 'Вернулись в магазин', text: retry.reason, notice: true };
    }
    if (game.roundNumber < 0 || game.roundNumber >= TUTORIAL_ROUNDS) return null;
    const round = game.roundNumber + 1;
    if (view === 'house' && round === 3) return { title: 'Выбери домик', text: 'Он усилит поле.', focus: 'house' };
    if (view === 'relic' && round === 4) return { title: 'Выбери артефакт', focus: 'relic' };
    if (view === 'progress' && round === 4 && game.state === STATE.Bumper) {
      return { title: 'Впереди спецраунд', text: 'В очереди будут спецчелы из отдельного Зала.', focus: 'next' };
    }
    if (view === 'shop' && round === 2) {
      return this.guidedPack(game)
        ? { title: 'Открой бесплатный пак', text: 'Весь пак попадёт в Зал. Вор мержится с Аферистом на поле.', focus: 'pack' }
        : { title: 'Начни раунд', focus: 'next' };
    }
    if (view === 'shop' && round === 3 && !game.packsBought && game.deckPacks.total() < game.maxBullets * game.ballsTotal &&
      game.shopPacks.some(pack => game.canBuyPack(pack))) {
      return { title: 'Пополни Зал', focus: 'packs' };
    }
    if (view === 'shop' && round === 4) {
      const improved = [...game.v25.houses.values()].some(house => house.houseLevel > this.checkpoint?.v25.houses.get(house.id)?.houseLevel);
      const affordable = game.shopPackHouses.items.some(stock => game.houseOffer(stock).cost <= game.tickets);
      if (!improved && affordable) return { title: 'Улучши домик',
        text: 'Домик поможет в спецраунде.', focus: 'upgrade' };
      return { title: 'Начни спецраунд', text: 'Домики остаются на поле.', focus: 'next' };
    }
    if (view === 'shop') return this.deletionLesson(game);
    if (view !== 'field' || game.state !== STATE.Building) return null;
    return this.fieldNote(game) ?? this.openingStep(game);
  }
}
