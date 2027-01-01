/**
 * シグナリングパネル
 *
 * ゲストがホストのコードを読み込み、返すコードを作る
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface SignalingPanelProps {
  /** @returns ホストに渡すアンサー */
  onAcceptOffer: (offer: string) => Promise<string>;
  onCancel: () => void;
  isConnected: boolean;
  /** 接続してからの失敗（満員で断られたなど） */
  connectionError: string | null;
}

export const SignalingPanel: React.FC<SignalingPanelProps> = ({
  onAcceptOffer,
  onCancel,
  isConnected,
  connectionError,
}) => {
  const [offerInput, setOfferInput] = useState('');
  const [lastAnswer, setAnswer] = useState('');
  // 接続に失敗したら、新しいコードでやり直せるようにする
  const answer = connectionError ? '' : lastAnswer;

  // 共通
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // クリップボードにコピー
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      setError('コピーに失敗しました');
    }
  };

  // ゲスト: オファー受け入れ
  const handleAcceptOffer = async () => {
    if (!offerInput.trim()) return;
    setIsProcessing(true);
    setError(null);
    setAnswer('');

    try {
      const generatedAnswer = await onAcceptOffer(offerInput.trim());
      setAnswer(generatedAnswer);
    } catch (err) {
      setError(err instanceof Error ? err.message : '接続コードを読み込めませんでした');
    } finally {
      setIsProcessing(false);
    }
  };

  // ゲストモードのUI（2段構成）
  const renderGuestUI = () => {
    if (isConnected) {
      return (
        <div className="space-y-4 text-center">
          <div className="text-green-400 text-4xl">✓</div>
          <p className="text-green-400 font-bold">接続完了！</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* ステップ1: ホストコード入力 */}
        <div>
          <label className="block text-white/60 text-xs uppercase tracking-wider mb-2">
            ステップ1: ホストのコードを貼り付け
          </label>
          <textarea
            value={offerInput}
            onChange={(e) => setOfferInput(e.target.value)}
            placeholder="ホストから受け取ったオファーコードを貼り付け"
            className="w-full h-24 p-3 bg-black/40 border border-white/20 rounded-lg text-white/90 text-xs font-mono resize-none placeholder-white/30 focus:border-blue-400 focus:outline-none transition-colors"
            disabled={answer !== ''}
          />
          {!answer && (
            <button
              onClick={handleAcceptOffer}
              disabled={isProcessing || !offerInput.trim()}
              className="w-full mt-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:from-gray-600 disabled:to-gray-500 text-white font-bold rounded-lg transition-all"
            >
              {isProcessing ? '処理中...' : 'アンサー生成'}
            </button>
          )}
        </div>

        {/* ステップ2: アンサーコード（生成後に表示） */}
        <div className="border-t border-white/10 pt-4">
          <label className="block text-white/60 text-xs uppercase tracking-wider mb-2">
            ステップ2: このコードをホストに送信
          </label>
          {answer ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="relative">
                <textarea
                  readOnly
                  value={answer}
                  className="w-full h-24 p-3 bg-green-900/30 border-2 border-green-500/50 rounded-lg text-white text-xs font-mono resize-none"
                />
                <button
                  onClick={() => copyToClipboard(answer)}
                  className="absolute top-2 right-2 px-3 py-1 bg-green-500 hover:bg-green-400 text-white text-xs font-bold rounded transition-colors"
                >
                  {copySuccess ? '✓ コピー済み' : 'コピー'}
                </button>
              </div>
              <div className="flex items-center justify-between mt-2">
                <p className="text-green-400 text-xs font-bold">
                  ✓ このコードをホストに送ってください
                </p>
                <div className="flex items-center gap-2 text-white/50 text-xs">
                  <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <span>接続待機中...</span>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="w-full h-24 p-3 bg-black/20 border border-dashed border-white/20 rounded-lg flex items-center justify-center">
              <span className="text-white/30 text-sm">
                ホストコードを入力するとここにアンサーコードが表示されます
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="w-full max-w-md mx-auto"
    >
      <div className="game-panel p-6">
        {/* ヘッダー */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-orbitron text-xl text-white font-bold">
            🎮 参加
          </h2>
          {!isConnected && (
            <button
              onClick={onCancel}
              className="text-white/50 hover:text-white/80 transition-colors"
            >
              ✕
            </button>
          )}
        </div>

        {/* エラー表示 */}
        <AnimatePresence>
          {(error ?? connectionError) && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-300 text-sm"
            >
              {error ?? connectionError}
            </motion.div>
          )}
        </AnimatePresence>

        {/* メインコンテンツ */}
        {renderGuestUI()}

        {/* 手順ガイド */}
        {!isConnected && (
          <div className="mt-6 pt-4 border-t border-white/10">
            <h3 className="text-white/60 text-xs uppercase tracking-wider mb-2">
              接続手順
            </h3>
            <ol className="text-white/50 text-xs space-y-1 list-decimal list-inside">
              <li>ホストからオファーコードを受け取る</li>
              <li>コードを貼り付けて「アンサー生成」</li>
              <li>生成されたアンサーコードをホストに送信</li>
              <li>接続完了を待つ</li>
            </ol>
          </div>
        )}
      </div>
    </motion.div>
  );
};
