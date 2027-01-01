import { GamePhase } from './GamePhase';
import { GameState, GamePhaseType, resetFieldEffects } from '../domain/game/GameState';
import { Card, Suit } from '../domain/card/Card';
import { Play } from '../domain/card/Play';
import { handGetCards, handIsEmpty } from '../domain/card/Hand';
import { Player } from '../domain/player/Player';
import { PlayerController } from '../domain/player/PlayerController';
import { PlayerRank } from '../domain/player/PlayerRank';
import { PresentationRequester } from '../domain/presentation/PresentationRequester';
import { GameEventEmitter } from '../domain/events/GameEventEmitter';
import { fieldAddPlay, fieldClear, fieldGetAllCards, fieldGetLastPlay, fieldIsEmpty } from '../domain/game/Field';
import { nextRandomInt } from '../domain/game/Random';
import { hashGameState } from '../domain/game/StateHash';
import { RuleEngine } from '../rules/base/RuleEngine';
import { canPlay } from '../rules/candidates/PlayCandidates';
import { EFFECT_DEFINITIONS, toCutIn } from '../rules/effects/EffectDefinitions';
import { TriggerEffect, TriggerEffectAnalyzer } from '../rules/effects/TriggerEffectAnalyzer';
import { FinishService, playersInTurnOrder } from './handlers/FinishService';
import { SpecialRuleExecutor } from './handlers/SpecialRuleExecutor';

/** 他の人が割り込んで止められる、8による場流し */
const EIGHT_CUT_EFFECTS: readonly TriggerEffect[] = ['8切り', '矢切の渡し', '強化8切り', '革命流し'];

/** 割り込めない場流し */
const FIELD_CLEAR_EFFECTS: readonly TriggerEffect[] = [
  '5切り', '6切り', '7切り', '救急車', 'ろくろ首', '暗殺', '33返し', 'スペ2返し', 'ジョーカー返し',
  '威厳', 'スペ階', '平安京流し', '融合革命', '融合革命終了', '追革', '追革終了',
];

const KEEP_TURN_EFFECTS: readonly TriggerEffect[] = ['9クイック', 'Qラブ'];
const SKIP_EFFECTS: readonly TriggerEffect[] = ['5スキップ', 'フリーメイソン', '10飛び', 'A税収'];
const INSTANT_WIN_EFFECTS: readonly TriggerEffect[] = ['大革命＋即勝利', 'テポドン'];

/**
 * プレイフェーズ
 *
 * update() 1回で、1人の手番（選択・効果の処理・次の手番の決定）を最後まで進める。
 */
export class PlayPhase implements GamePhase {
  readonly type = GamePhaseType.PLAY;
  private finishService: FinishService;
  private specialRules: SpecialRuleExecutor;

  constructor(
    private playerControllers: Map<string, PlayerController>,
    private ruleEngine: RuleEngine,
    private eventBus: GameEventEmitter,
    private presentationRequester: PresentationRequester
  ) {
    this.finishService = new FinishService(presentationRequester);
    this.specialRules = new SpecialRuleExecutor(
      playerControllers, presentationRequester, this.finishService, new TriggerEffectAnalyzer()
    );
  }

  async enter(gameState: GameState): Promise<void> {
    gameState.isFirstTurn = true;
    gameState.currentPlayerIndex = this.chooseFirstPlayer(gameState);
    this.skipFinishedPlayers(gameState);
    await this.specialRules.setGuillotineClock(gameState);
  }

  async update(gameState: GameState): Promise<GamePhaseType | null> {
    if (this.isRoundOver(gameState)) return this.endRound(gameState);

    const wasTeleforceActive = gameState.teleforceCountdown !== null;
    gameState.turnNumber++;
    await this.takeTurn(gameState, gameState.players[gameState.currentPlayerIndex]);
    this.skipFinishedPlayers(gameState);

    if (wasTeleforceActive && gameState.teleforceCountdown !== null) {
      gameState.teleforceCountdown--;
      if (gameState.teleforceCountdown <= 0) this.finishService.finishRemaining(gameState);
    }

    const nextPhase = this.isRoundOver(gameState) ? this.endRound(gameState) : null;
    this.eventBus.emit('turn:completed', {
      gameState,
      turnNumber: gameState.turnNumber,
      stateHash: hashGameState(gameState),
    });
    return nextPhase;
  }

  async exit(_gameState: GameState): Promise<void> {}

  private isRoundOver(gameState: GameState): boolean {
    return gameState.players.filter(p => !p.isFinished).length <= 1;
  }

  private endRound(gameState: GameState): GamePhaseType {
    this.finishService.finishRemaining(gameState);
    return GamePhaseType.RESULT;
  }

  /** ダイヤ3の持ち主、いなければ大貧民、それもいなければランダムに親を決める */
  private chooseFirstPlayer(gameState: GameState): number {
    const { players, ruleSettings } = gameState;
    if (ruleSettings.diamond3Start) {
      const holder = players.findIndex(p =>
        handGetCards(p.hand).some(c => c.suit === Suit.DIAMOND && c.rank === '3'));
      if (holder !== -1) return holder;
    }
    const daihinmin = players.findIndex(p => p.rank === PlayerRank.DAIHINMIN);
    return daihinmin !== -1 ? daihinmin : nextRandomInt(gameState, players.length);
  }

  // ========== 手番 ==========

  private async takeTurn(gameState: GameState, player: Player): Promise<void> {
    const controller = this.playerControllers.get(player.id);
    if (!controller) throw new Error(`Player controller not found for ${player.id}`);

    if (this.mustPassForLeisure(gameState, player)) {
      gameState.hasDaifugoPassedFirst = true;
      await this.presentationRequester.requestCutIns([toCutIn('大富豪の余裕')]);
      await this.handlePass(gameState, player);
      return;
    }

    await this.useOptionalRules(gameState, player);
    if (player.isFinished) {
      await this.handleFinishFlow(gameState);
      await this.advanceTurn(gameState, 1);
      return;
    }

    const selectedCards = await controller.chooseCardsInHand({
      validate: cards => this.ruleEngine.validate(player, cards, gameState.field, gameState),
    });
    if (selectedCards.length === 0) {
      await this.handlePass(gameState, player);
    } else {
      await this.handlePlay(gameState, player, selectedCards);
    }
  }

  /** 大富豪の余裕: 大富豪は最初の1手で必ずパスする */
  private mustPassForLeisure(gameState: GameState, player: Player): boolean {
    return gameState.ruleSettings.daifugoLeisure && !gameState.hasDaifugoPassedFirst &&
      player.rank === PlayerRank.DAIFUGO;
  }

  /** カードを出す前に使える任意のルール */
  private async useOptionalRules(gameState: GameState, player: Player): Promise<void> {
    const offers = [
      () => this.specialRules.offerSupplyAid(gameState, player),
      () => this.specialRules.offerCatapult(gameState, player),
      () => this.specialRules.offerGuerrilla(gameState, player),
      () => this.specialRules.offerBananaIce(gameState, player),
    ];
    for (const offer of offers) {
      await offer();
      this.finishService.settle(gameState);
      if (player.isFinished) return;
    }
    this.specialRules.sortHands(gameState);
  }

  private async handlePlay(gameState: GameState, player: Player, cards: Card[]): Promise<void> {
    const validation = this.ruleEngine.validate(player, cards, gameState.field, gameState);
    if (!validation.valid || !validation.play) {
      throw new Error(`Invalid play: ${validation.reason ?? 'unknown error'}`);
    }
    const { play, triggeredEffects = [] } = validation;
    const previousFieldPlayerId = gameState.field.currentPlayerId;

    const playedIds = new Set(play.cards.map(c => c.id));
    player.hand.cards = player.hand.cards.filter(c => !playedIds.has(c.id));
    fieldAddPlay(gameState.field, play, player.id);
    gameState.passCount = 0;
    gameState.isFirstTurn = false;
    gameState.isTenFreeActive = false;
    this.presentationRequester.addLog({
      type: 'play',
      playerName: player.name,
      message: `${play.cards.length}枚のカードを出した`,
      cards: play.cards,
    });
    await this.presentationRequester.settle();

    if (await this.specialRules.offerScavenging(gameState, player)) {
      this.finishService.settle(gameState);
      await this.advanceTurn(gameState, 1);
      return;
    }

    // ラッキーセブンは、誰かが上に重ねた時点で破れる
    gameState.luckySeven = null;

    const isCancelled = await this.specialRules.offerSpadeCounter(gameState, player, play, triggeredEffects);
    const effects = isCancelled ? [] : triggeredEffects;

    await this.applyEffects(gameState, player, play, effects);

    // 効果で手札が動く前に、出し切った人の上がりを確定させる
    if (handIsEmpty(player.hand) || effects.some(e => INSTANT_WIN_EFFECTS.includes(e))) {
      this.finishService.finish(gameState, player);
    } else if (this.specialRules.isDokan(gameState, player)) {
      await this.presentationRequester.requestCutIns([toCutIn('どかん')]);
      this.finishService.finish(gameState, player);
    }
    this.finishService.settle(gameState);

    const counter = effects.some(e => EIGHT_CUT_EFFECTS.includes(e))
      ? await this.specialRules.offerEightCutCounter(gameState, player)
      : null;
    const isEightCutStopped = counter !== null && counter.counter !== '8切り返し';
    this.finishService.settle(gameState);

    await this.specialRules.execute(gameState, player, play, effects);
    await this.presentationRequester.settle();
    if (this.isRoundOver(gameState)) return;

    const clearsField = effects.some(e =>
      FIELD_CLEAR_EFFECTS.includes(e) || (EIGHT_CUT_EFFECTS.includes(e) && !isEightCutStopped));
    if (clearsField) {
      await this.clearField(gameState, effects.includes('強化8切り') && !isEightCutStopped);
    } else if (player.isFinished) {
      await this.handleFinishFlow(gameState);
    }

    await this.decideNextTurn(gameState, player, effects, {
      isCleared: clearsField,
      newLeader: counter?.counter === '8切り返し' ? counter.by : null,
      previousFieldPlayerId,
    });
  }

  private async applyEffects(
    gameState: GameState, player: Player, play: Play, effects: readonly TriggerEffect[]
  ): Promise<void> {
    if (effects.length === 0) return;
    const wasEveryoneHeimin = gameState.isEveryoneHeimin;
    for (const effect of effects) {
      EFFECT_DEFINITIONS[effect].apply?.(gameState, { player, play });
    }
    this.specialRules.sortHands(gameState);

    const shown = [...effects];
    if (gameState.isEveryoneHeimin && !wasEveryoneHeimin) shown.push('四民平等');
    await this.presentationRequester.requestCutIns(shown.map(toCutIn));
    this.presentationRequester.addLog({
      type: 'effect',
      playerName: player.name,
      message: '発動',
      effectNames: shown,
    });
  }

  /** カードを出したあとの手番を決める */
  private async decideNextTurn(
    gameState: GameState,
    player: Player,
    effects: readonly TriggerEffect[],
    result: { isCleared: boolean; newLeader: Player | null; previousFieldPlayerId: string | null }
  ): Promise<void> {
    if (result.newLeader && !result.newLeader.isFinished) {
      gameState.currentPlayerIndex = gameState.players.indexOf(result.newLeader);
      return;
    }

    if (effects.includes('融合革命') || effects.includes('融合革命終了')) {
      // 場のカードを出した人と重ねた人は、どちらも1回休み
      const others = playersInTurnOrder(gameState, gameState.currentPlayerIndex).filter(p => !p.isFinished && p !== player);
      const nextIndex = others.findIndex(p => p.id !== result.previousFieldPlayerId);
      if (nextIndex !== -1) {
        gameState.currentPlayerIndex = gameState.players.indexOf(others[nextIndex]);
        if (nextIndex > 0) this.presentationRequester.showSkip(others.slice(0, nextIndex));
        return;
      }
    }

    const keepsTurn = result.isCleared || effects.some(e => KEEP_TURN_EFFECTS.includes(e));
    if (keepsTurn && !player.isFinished) return;
    await this.advanceTurn(gameState, effects.some(e => SKIP_EFFECTS.includes(e)) && !result.isCleared ? 2 : 1);
  }

  private async handlePass(gameState: GameState, player: Player): Promise<void> {
    this.presentationRequester.addLog({ type: 'pass', playerName: player.name, message: 'パス' });
    await this.presentationRequester.settle();
    gameState.passCount++;
    gameState.isTenFreeActive = false;

    if (this.isDefeatedByPass(gameState, player)) this.finishService.defeat(gameState, player);
    if (this.isRoundOver(gameState)) return;

    // 場が空なのに全員がパスしたら、もう誰も出せない
    const activePlayers = gameState.players.filter(p => !p.isFinished);
    if (fieldIsEmpty(gameState.field) && gameState.passCount >= activePlayers.length &&
      !activePlayers.some(p => canPlay(p, gameState, this.ruleEngine))) {
      this.finishService.finishRemaining(gameState);
      return;
    }

    await this.advanceTurn(gameState, 1);
  }

  /** パスで進むカウントダウンをすべて進め、このパスで敗北するかを返す */
  private isDefeatedByPass(gameState: GameState, player: Player): boolean {
    let isDefeated = gameState.isDamianActive;
    if (gameState.deathSentenceTarget === player.id) {
      gameState.deathSentenceTarget = null;
      isDefeated = true;
    }
    for (const key of ['endCountdownValue', 'guillotineClockCount'] as const) {
      const rest = gameState[key];
      if (rest === null) continue;
      gameState[key] = rest > 1 ? rest - 1 : null;
      if (rest <= 1) isDefeated = true;
    }
    return isDefeated;
  }

  // ========== 手番の移動と場流し ==========

  /**
   * 手番を steps 人分進める。
   * 場のカードを出した人の席まで戻ったら、誰も上に出せなかったということなので場を流す。
   */
  private async advanceTurn(gameState: GameState, steps: number): Promise<void> {
    const { players, field } = gameState;
    const direction = gameState.isReversed ? -1 : 1;
    let index = gameState.currentPlayerIndex;
    let hasReturned = false;
    const skipped: Player[] = [];

    for (let i = 0; i < steps && !hasReturned; i++) {
      if (i > 0) skipped.push(players[index]);
      do {
        index = (index + direction + players.length) % players.length;
        if (players[index].id === field.currentPlayerId) hasReturned = true;
      } while (players[index].isFinished);
    }

    gameState.currentPlayerIndex = index;
    if (skipped.length > 0) this.presentationRequester.showSkip(skipped);
    if (hasReturned) await this.clearField(gameState, false);
  }

  private skipFinishedPlayers(gameState: GameState): void {
    const next = playersInTurnOrder(gameState, gameState.currentPlayerIndex).find(p => !p.isFinished);
    if (next) gameState.currentPlayerIndex = gameState.players.indexOf(next);
  }

  /** 上がり流し: 手番の人が上がったら場が流れる */
  private async handleFinishFlow(gameState: GameState): Promise<void> {
    if (!gameState.ruleSettings.finishFlow || fieldIsEmpty(gameState.field)) return;
    await this.presentationRequester.requestCutIns([toCutIn('上がり流し')]);
    await this.clearField(gameState, false);
  }

  /** @param excludes 場のカードを捨て札にせず、ゲームから取り除くか */
  private async clearField(gameState: GameState, excludes: boolean): Promise<void> {
    const lastPlay = fieldGetLastPlay(gameState.field);
    const owner = gameState.players.find(p => p.id === lastPlay?.playerId);

    (excludes ? gameState.excludedCards : gameState.discardPile).push(...fieldGetAllCards(gameState.field));
    fieldClear(gameState.field);
    resetFieldEffects(gameState);
    this.countDownElevenBack(gameState);
    this.specialRules.sortHands(gameState);
    await this.presentationRequester.settle();

    const luckyPlayer = gameState.players.find(p => p.id === gameState.luckySeven?.playerId);
    gameState.luckySeven = null;
    if (luckyPlayer && !luckyPlayer.isFinished) this.finishService.finish(gameState, luckyPlayer);

    if (!owner || owner.isFinished || !lastPlay) return;
    if (gameState.ruleSettings.nextAce && lastPlay.play.cards.some(c => c.rank === 'A')) {
      await this.presentationRequester.requestCutIns([toCutIn('次期エース')]);
    }
    if (lastPlay.play.cards.some(c => c.rank === '3')) {
      await this.specialRules.salvage(gameState, owner);
      this.specialRules.sortHands(gameState);
    }
  }

  /** 11バックは場が流れると終わるが、強化Jバックなら決まった回数だけ続く */
  private countDownElevenBack(gameState: GameState): void {
    if (!gameState.isElevenBack) return;
    gameState.elevenBackDuration = Math.max(0, gameState.elevenBackDuration - 1);
    if (gameState.elevenBackDuration === 0) gameState.isElevenBack = false;
  }
}
