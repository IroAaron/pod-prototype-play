import { comboPreview, copyGameCheckpoint, K, STATE } from './engine.js?v=55b174a365';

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

const thiefId = 'c_start_bandit_1_1';
const swindlerId = 'c_chel_money_per_rich_for_ball_pass_1';
const firstCombo = { coord: K(2, 3), title: 'Собери комбо', text: 'Поставь Вора рядом с Аферистом.' };

const roundLessons = {
  2: { title: 'Попробуй сам', text: 'Наведи на клетку, чтобы проверить комбо.' },
  3: { title: 'Твой ход' },
  4: { title: 'Играй спецчелами', text: 'Прочитай правило над очередью.' },
};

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

  fieldNote(game) {
    if (game.state !== STATE.Building) return null;
    if (game.roundNumber === 0 && game.ballUsed === 1) {
      if (!this.quotaVisible(game)) {
        return { title: 'Доход обеих круток складывается', focus: 'income', acknowledge: 'income', button: 'Дальше' };
      }
      if (!this.seen.has('quota')) {
        const { moneyScore, moneyQuota } = game.roulette;
        return { title: `Долг $${moneyQuota - moneyScore}`, text: 'Доведи счёт до $0, чтобы закрыть квоту.',
          focus: 'quota', acknowledge: 'quota' };
      }
    }
    if (game.roundNumber === 1 && game.comboMultiplier > 1 && !this.seen.has('combo')) {
      return { title: 'Множитель комбо', text: 'Мержи повышают множитель дохода за крутку.',
        focus: 'combo', acknowledge: 'combo' };
    }
    if (game.roundNumber === 2 && !this.seen.has('experience')) {
      return { title: 'Банка опыта', text: 'Сюда идёт доход сверх квоты.', focus: 'experience', acknowledge: 'experience' };
    }
    return null;
  }

  guidedPack(game) {
    if (game.state !== STATE.Shopping || game.roundNumber !== 1 || game.packsBought || this.retry?.round === 1) return null;
    return game.shopPacks.find(pack => pack.id === game.data.meta.engine.tutorialFirstPack && game.canBuyPack(pack)) ?? null;
  }

  openingStep(game) {
    if (game.state !== STATE.Building) return null;
    if (game.roundNumber === 0) return opening[game.ballUsed]?.[game.maxBullets - game.bullets] ?? null;
    if (game.roundNumber !== 1 || game.ballUsed || this.seen.has('combo') ||
      game.comboMultiplier > 1 || game.nextItem?.id !== thiefId) return null;
    const cell = game.roulette.cells.get(firstCombo.coord);
    if (cell && game.isSilhouette(cell.mainItem?.id) &&
      comboPreview(game, cell, game.nextItem).some(recipe => recipe.from === thiefId && recipe.with === swindlerId)) return firstCombo;
    return null;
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
    if (retry?.round === game.roundNumber && view === (game.roundNumber ? 'shop' : 'field')) {
      return { title: game.roundNumber ? 'Вернулись в магазин' : 'Снова перед первой круткой',
        text: retry.reason,
        notice: true };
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
        ? { title: 'Открой бесплатный пак', text: 'Вор из пака мержится с Аферистом на поле.', focus: 'pack' }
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
    if (view !== 'field' || game.state !== STATE.Building) return null;
    return this.fieldNote(game) ?? this.openingStep(game) ?? roundLessons[round] ?? null;
  }
}
