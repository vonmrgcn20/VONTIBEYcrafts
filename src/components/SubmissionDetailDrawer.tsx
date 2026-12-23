import React, { useEffect, useState } from 'react';
import { ArrowUp, MessageSquare, Trash2, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CATEGORY_LABELS,
  FIELD_LIMITS,
  PLATING_LABELS,
  SHAPE_LABELS,
  STATUS_LABELS,
  Submission,
  SubmissionComment,
  SubmissionStatus,
} from '../types';
import {
  addSubmissionComment,
  deleteSubmissionComment,
  loadSubmissionComments,
} from '../services/firestoreService';
import { PinPreviewArt } from './PinPreviewArt';

interface SubmissionDetailDrawerProps {
  submission: Submission | null;
  user: User | null;
  isAdmin: boolean;
  hasVoted: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onToggleVote: (submission: Submission) => Promise<void>;
  onStatusChange: (submissionId: string, status: SubmissionStatus) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  onCommentCountChanged: (submissionId: string, delta: number) => void;
}

function formatRelativeTime(ts: { toDate: () => Date } | null): string {
  if (!ts) return 'Just now';
  const date = ts.toDate();
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function SubmissionDetailDrawer({
  submission,
  user,
  isAdmin,
  hasVoted,
  onClose,
  onSignIn,
  onToggleVote,
  onStatusChange,
  onDeleteSubmission,
  onCommentCountChanged,
}: SubmissionDetailDrawerProps) {
  const [comments, setComments] = useState<SubmissionComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!submission) return;
    setConfirmDeleteSub(false);
    setCommentError(null);
    setCommentBody('');

    if (submission.isExample) {
      setComments([]);
      setLoadingComments(false);
      return;
    }

    let cancelled = false;
    setLoadingComments(true);
    loadSubmissionComments(submission.id)
      .then((list) => {
        if (!cancelled) setComments(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setCommentError(err instanceof Error ? err.message : 'Unable to load comments.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });

    return () => {
      cancelled = true;
    };
  }, [submission?.id, submission?.isExample]);

  useEffect(() => {
    if (!submission) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submission, onClose]);

  if (!submission) return null;

  const isOwner = Boolean(user && submission.authorId === user.uid);
  const canDelete = !submission.isExample && (isOwner || isAdmin);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submission.isExample) return;
    setCommentError(null);

    if (!user) {
      setCommentError('Please sign in with Google to comment.');
      return;
    }

    const trimmed = commentBody.trim();
    if (trimmed.length < FIELD_LIMITS.COMMENT_MIN) {
      setCommentError(`Please enter at least ${FIELD_LIMITS.COMMENT_MIN} characters.`);
      return;
    }

    setPostingComment(true);
    try {
      const created = await addSubmissionComment(submission.id, trimmed, user);
      setComments((prev) => [...prev, created]);
      setCommentBody('');
      onCommentCountChanged(submission.id, 1);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setCommentError(null);
    try {
      await deleteSubmissionComment(submission.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onCommentCountChanged(submission.id, -1);
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not remove comment.');
    }
  };

  const handleConfirmDeleteSubmission = async () => {
    setBusyAction(true);
    try {
      await onDeleteSubmission(submission.id);
      onClose();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not delete submission.');
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-xl h-full overflow-y-auto border-l border-[#dcd7d0] shadow-[-12px_0_40px_rgba(20,21,26,0.12)] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#dcd7d0] sticky top-0 bg-white z-10">
          <div className="text-xs text-[#5e5c5a] truncate">
            {CATEGORY_LABELS[submission.category]}
            <span aria-hidden="true"> · </span>
            {submission.submissionType === 'design_upload' ? 'Uploaded artwork' : 'Recommendation'}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close submission details"
            className="p-2 text-[#5e5c5a] hover:text-[#38383a] rounded-lg hover:bg-[#efece7] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1">
          <PinPreviewArt
            imageUrl={submission.imageUrl}
            title={submission.title}
            category={submission.category}
            plating={submission.plating}
            badgeShape={submission.badgeShape}
            accentColor={submission.accentColor}
            motif={submission.motif}
            size="modal"
          />

          <div className="p-6 space-y-6">
            <div>
              <div className="text-xs text-[#5e5c5a] mb-2">
                {submission.authorName}
                <span aria-hidden="true"> · </span>
                {formatRelativeTime(submission.createdAt)}
                <span aria-hidden="true"> · </span>
                {STATUS_LABELS[submission.status]}
              </div>
              <h2 id="detail-drawer-title" className="text-2xl font-semibold text-[#38383a] leading-snug">
                {submission.title}
              </h2>
              <p className="text-sm text-[#4d4b4a] leading-relaxed mt-3">
                {submission.description}
              </p>

              <div className="mt-4 pt-4 border-t border-[#dcd7d0] flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#5e5c5a]">
                <span>
                  Finish: <strong className="font-medium text-[#38383a]">{PLATING_LABELS[submission.plating]}</strong>
                </span>
                <span>
                  Shape: <strong className="font-medium text-[#38383a]">{SHAPE_LABELS[submission.badgeShape]}</strong>
                </span>
              </div>
            </div>

            {/* Action bar: vote + optional admin status + owner delete */}
            <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[#dcd7d0]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={submission.isExample}
                  onClick={() => onToggleVote(submission)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    submission.isExample
                      ? 'bg-[#efece7] text-[#5e5c5a] cursor-default'
                      : hasVoted
                        ? 'bg-[#8b1e24] text-white cursor-pointer'
                        : 'bg-[#efece7] text-[#38383a] hover:bg-[#dcd7d0] cursor-pointer'
                  }`}
                >
                  <ArrowUp className="w-4 h-4" />
                  <span>{hasVoted ? 'Recommended' : 'Recommend'}</span>
                  <span className="font-mono tabular-nums">{submission.voteCount}</span>
                </button>

                <span className="inline-flex items-center gap-1.5 text-sm text-[#5e5c5a]">
                  <MessageSquare className="w-4 h-4" />
                  <span className="font-mono tabular-nums">{submission.commentCount}</span>
                </span>
              </div>

              {isAdmin && !submission.isExample && (
                <select
                  aria-label="Update production status"
                  value={submission.status}
                  onChange={(e) => onStatusChange(submission.id, e.target.value as SubmissionStatus)}
                  className="px-3 py-1.5 text-xs font-medium border border-[#c9c3ba] rounded-lg bg-white text-[#38383a]"
                >
                  <option value="open">Open for votes</option>
                  <option value="in_review">In review</option>
                  <option value="selected">Selected for drop</option>
                </select>
              )}

              {canDelete && !confirmDeleteSub && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSub(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#be123c] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>

            {confirmDeleteSub && (
              <div className="flex items-center justify-between gap-3 p-3 bg-[#fff1f2] border border-[#fecdd3] rounded-lg text-xs">
                <span className="text-[#881337] font-medium">
                  Remove this submission from the board?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSub(false)}
                    className="px-2.5 py-1 text-[#5e5c5a] hover:text-[#38383a] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleConfirmDeleteSubmission}
                    className="px-3 py-1 bg-[#be123c] text-white rounded font-medium hover:bg-[#9f1239] disabled:opacity-60 cursor-pointer"
                  >
                    Confirm delete
                  </button>
                </div>
              </div>
            )}

            {/* Comments thread */}
            <section aria-label="Comments">
              <h3 className="text-base font-semibold text-[#38383a] mb-4">
                Community thoughts (<span className="font-mono tabular-nums">{submission.commentCount}</span>)
              </h3>

              {submission.isExample ? (
                <p className="text-sm text-[#5e5c5a] py-4 border-b border-[#dcd7d0]">
                  This is a studio example preview. Submit your own design or ask the shop owner to publish starter designs to start live discussions.
                </p>
              ) : (
                <>
                  {loadingComments ? (
                    <p className="text-sm text-[#5e5c5a] py-4">Loading comments...</p>
                  ) : comments.length === 0 ? (
                    <p className="text-sm text-[#5e5c5a] py-4">
                      No comments yet. Share what you think about the colorway, finish, or sizing.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#dcd7d0] mb-5">
                      {comments.map((comment) => {
                        const canRemove = Boolean(
                          user && (comment.authorId === user.uid || isAdmin)
                        );
                        return (
                          <li key={comment.id} className="py-3.5">
                            <div className="flex items-center justify-between gap-3 mb-1">
                              <span className="text-xs text-[#5e5c5a]">
                                <strong className="font-medium text-[#38383a]">
                                  {comment.authorName}
                                </strong>
                                <span aria-hidden="true"> · </span>
                                {formatRelativeTime(comment.createdAt)}
                              </span>
                              {canRemove && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  aria-label="Delete comment"
                                  className="text-xs text-[#5e5c5a] hover:text-[#be123c] transition-colors cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                            <p className="text-sm text-[#38383a] leading-relaxed whitespace-pre-wrap">
                              {comment.body}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {user ? (
                    <form onSubmit={handleCommentSubmit} className="space-y-2.5 pt-2">
                      <div className="flex items-center justify-between">
                        <label htmlFor="comment-input" className="text-xs font-medium text-[#5e5c5a]">
                          Add a comment as {user.displayName || 'Collector'}
                        </label>
                        <span className="text-xs font-mono tabular-nums text-[#5e5c5a]">
                          {commentBody.length}/{FIELD_LIMITS.COMMENT_MAX}
                        </span>
                      </div>
                      <textarea
                        id="comment-input"
                        rows={3}
                        maxLength={FIELD_LIMITS.COMMENT_MAX}
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        placeholder="Suggest a plating color, ask about sizing, or cheer the design on..."
                        className="w-full px-3.5 py-2.5 text-sm border border-[#c9c3ba] rounded-lg bg-white text-[#38383a] placeholder:text-[#7a7672]"
                      />
                      {commentError && (
                        <p role="alert" className="text-xs font-medium text-[#be123c]">
                          {commentError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={postingComment}
                        className="px-4 py-2 text-sm font-medium text-white bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {postingComment ? 'Posting...' : 'Post Comment'}
                      </button>
                    </form>
                  ) : (
                    <div className="pt-3 border-t border-[#dcd7d0] flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#5e5c5a]">
                        Sign in to comment or recommend this design.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCommentError(null);
                          onSignIn().catch((err) =>
                            setCommentError(
                              err instanceof Error ? err.message : 'Sign-in cancelled.'
                            )
                          );
                        }}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#8b1e24] rounded-lg hover:bg-[#6d1419] transition-colors cursor-pointer"
                      >
                        Sign in with Google
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
