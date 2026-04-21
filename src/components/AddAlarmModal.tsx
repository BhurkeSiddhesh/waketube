import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Alarm, DayOfWeek, DAYS_LABELS, FULL_DAYS_LABELS } from '../types';
import { X, Youtube, Clock, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import clsx from 'clsx';
import { useVideoHistory } from '../hooks/useVideoHistory';
import { fetchYouTubeTitle, isValidYouTubeUrl } from '../utils/youtube';
import { geminiService } from '../services/geminiService';

interface AddAlarmModalProps {
  onClose: () => void;
  onSave: (alarm: Omit<Alarm, 'id'>) => void;
  onUpdate?: (alarm: Alarm) => void;
  alarm?: Alarm; // If provided, we're editing this alarm
}


const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

// Get time-based label suggestions
const getTimeBasedSuggestion = (hour: number): string => {
  if (hour >= 5 && hour < 7) return "Early Bird Rise";
  if (hour >= 7 && hour < 9) return "Morning Energy";
  if (hour >= 9 && hour < 12) return "Mid-Morning Focus";
  if (hour >= 12 && hour < 14) return "Lunch Break";
  if (hour >= 14 && hour < 17) return "Afternoon Power";
  if (hour >= 17 && hour < 20) return "Evening Wind Down";
  if (hour >= 20 && hour < 23) return "Night Mode";
  return "Late Night Vibes";
};

const AddAlarmModal: React.FC<AddAlarmModalProps> = React.memo(({ onClose, onSave, onUpdate, alarm: editingAlarm }) => {
  const isEditing = !!editingAlarm;

  const [time, setTime] = useState(() => {
    if (editingAlarm) return editingAlarm.time;
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  });

  const currentHour = new Date().getHours();
  const suggestedLabel = useMemo(() => getTimeBasedSuggestion(currentHour), [currentHour]);

  const [label, setLabel] = useState(editingAlarm?.label || '');
  const [videoUrl, setVideoUrl] = useState(editingAlarm?.videoUrl || 'https://www.youtube.com/watch?v=7GlsxNI4LVI');
  const [videoTitle, setVideoTitle] = useState<string | null>(null);
  const [isFetchingTitle, setIsFetchingTitle] = useState(false);

  // AI Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingAI, setIsSearchingAI] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>(() => {
    if (editingAlarm) return editingAlarm.days;
    const today = new Date().getDay() as DayOfWeek;
    return [today];
  });

  const { videos, addVideo, removeVideo } = useVideoHistory();

  // Generate unique IDs for form inputs to ensure accessibility
  const labelId = React.useId();
  const videoId = React.useId();

  // Fetch title when URL changes (debounced)
  const fetchTitle = useCallback(async (url: string) => {
    if (!url || !isValidYouTubeUrl(url)) {
      setVideoTitle(null);
      return;
    }

    setIsFetchingTitle(true);
    const title = await fetchYouTubeTitle(url);
    setVideoTitle(title);
    setIsFetchingTitle(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTitle(videoUrl);
    }, 500); // Debounce 500ms

    return () => clearTimeout(timer);
  }, [videoUrl, fetchTitle]);

  const handleAISearch = async () => {
    if (!searchQuery.trim()) return;

    setIsSearchingAI(true);
    setSearchError(null);

    // Check if API key is available before making the call
    if (!geminiService.isAvailable()) {
      setIsSearchingAI(false);
      setSearchError('AI Search unavailable (API Key missing). Please enter a URL manually.');
      return;
    }

    const result = await geminiService.searchYouTube(searchQuery);

    if (result) {
      setVideoUrl(result.url);
      setLabel(result.title.substring(0, 30)); // Update label to song name
      setVideoTitle(result.title);
      setSearchQuery(''); // Clear search on success
    } else {
      // Improved error handling
      setSearchError('No matching video found. Try a different description.');
    }

    setIsSearchingAI(false);
  };

  const toggleDay = (day: DayOfWeek) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter(d => d !== day));
    } else {
      setSelectedDays([...selectedDays, day].sort());
    }
  };

  const handleSave = () => {
    // Always save video to history if URL is valid (use title or fallback)
    if (videoUrl && isValidYouTubeUrl(videoUrl)) {
      addVideo(videoUrl, videoTitle || 'YouTube Video');
    }

    const alarmData = {
      time,
      days: selectedDays,
      enabled: editingAlarm?.enabled ?? true,
      videoUrl: isValidYouTubeUrl(videoUrl) ? videoUrl : '',
      label: label || suggestedLabel,
    };

    if (isEditing && editingAlarm && onUpdate) {
      onUpdate({ ...alarmData, id: editingAlarm.id });
    } else {
      onSave(alarmData);
    }
    onClose();
  };

  const selectFromHistory = (url: string, title: string) => {
    setVideoUrl(url);
    setVideoTitle(title);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4 sm:p-0 animate-in fade-in duration-200">
      <div className="glass-strong w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-10 sm:zoom-in-95 duration-300">

        {/* Header */}
        <div className="flex justify-between items-center p-5 border-b border-borderDim">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Clock size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-body">{isEditing ? 'Edit Alarm' : 'New Alarm'}</h2>
              <p className="text-xs text-gray-500">{isEditing ? editingAlarm?.label || 'Modify your alarm' : suggestedLabel}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-body hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto no-scrollbar">

          {/* Time Input - Custom Dropdowns */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-gray-500 uppercase tracking-wider">Time</legend>
            <div className="flex gap-4">
              <div className="flex-1 relative">
                <select
                  aria-label="Hour"
                  value={time.split(':')[0]}
                  onChange={(e) => setTime(`${e.target.value}:${time.split(':')[1]}`)}
                  className="w-full glass text-4xl sm:text-5xl font-mono p-4 rounded-xl border border-borderDim focus:border-primary focus:outline-none text-center text-body appearance-none bg-transparent cursor-pointer"
                  style={{ textAlignLast: 'center' }}
                >
                  {HOURS.map(hour => (
                    <option key={hour} value={hour} className="text-body bg-white dark:bg-gray-800">{hour}</option>
                  ))}
                </select>
                <div className="absolute top-1/2 -translate-y-1/2 right-2 pointer-events-none text-gray-400 text-xs font-bold">HR</div>
              </div>
              <div className="text-4xl sm:text-5xl font-mono flex items-center text-gray-400">:</div>
              <div className="flex-1 relative">
                <select
                  aria-label="Minute"
                  value={time.split(':')[1]}
                  onChange={(e) => setTime(`${time.split(':')[0]}:${e.target.value}`)}
                  className="w-full glass text-4xl sm:text-5xl font-mono p-4 rounded-xl border border-borderDim focus:border-primary focus:outline-none text-center text-body appearance-none bg-transparent cursor-pointer"
                  style={{ textAlignLast: 'center' }}
                >
                  {MINUTES.map(minute => (
                    <option key={minute} value={minute} className="text-body bg-white dark:bg-gray-800">{minute}</option>
                  ))}
                </select>
                <div className="absolute top-1/2 -translate-y-1/2 right-2 pointer-events-none text-gray-400 text-xs font-bold">MIN</div>
              </div>
            </div>
          </fieldset>

          {/* Days Selection */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-gray-500 uppercase tracking-wider">Repeats</legend>
            <div className="flex justify-between gap-1.5">
              {DAYS_LABELS.map((dayLabel, idx) => (
                <button
                  key={idx}
                  aria-label={FULL_DAYS_LABELS[idx]}
                  data-testid={`day-toggle-${idx}`}
                  onClick={() => toggleDay(idx as DayOfWeek)}
                  className={clsx(
                    "flex-1 h-10 rounded-lg flex items-center justify-center text-sm font-medium transition-all",
                    selectedDays.includes(idx as DayOfWeek)
                      ? "bg-primary text-white"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-body"
                  )}
                >
                  {dayLabel}
                </button>
              ))}
            </div>
          </fieldset>

          {/* YouTube URL Input */}
          <div className="space-y-3">
            <label htmlFor={videoId} className="text-xs font-medium text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
              <Youtube size={14} className="text-danger" />
              YouTube Video
            </label>

            {/* AI Search */}
            <div className="relative">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (searchError) setSearchError(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAISearch()}
                  placeholder="✨ Describe a mood or song..."
                  className={clsx(
                    "flex-1 glass text-sm p-3 rounded-lg border focus:border-primary focus:outline-none text-body placeholder:text-gray-400",
                    searchError ? "border-red-300 bg-red-50/50" : "border-borderDim"
                  )}
                />
                <button
                  onClick={handleAISearch}
                  disabled={isSearchingAI || !searchQuery.trim()}
                  className="bg-gradient-to-br from-primary to-primary-dark text-white p-3 rounded-lg shadow-sm hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Ask AI to find a video"
                >
                  {isSearchingAI ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                </button>
              </div>
              {searchError && (
                <div className="absolute -bottom-6 left-0 flex items-center gap-1.5 text-xs text-red-500 animate-in slide-in-from-top-1">
                  <AlertCircle size={12} />
                  {searchError}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 my-2">
               <div className="h-px bg-borderDim flex-1"></div>
               <span className="text-[10px] text-gray-400 uppercase font-medium">OR</span>
               <div className="h-px bg-borderDim flex-1"></div>
            </div>

            {/* Saved Videos Dropdown - Always visible when videos exist */}
            <div className="space-y-2">
              <select
                aria-label="Recent Videos"
                value=""
                onChange={(e) => {
                  const video = videos.find(v => v.url === e.target.value);
                  if (video) {
                    selectFromHistory(video.url, video.title);
                  }
                }}
                className="w-full glass text-sm p-3 rounded-lg border border-borderDim focus:border-primary focus:outline-none text-body bg-transparent cursor-pointer"
                data-testid="video-select"
                disabled={videos.length === 0}
              >
                <option value="" disabled hidden className="bg-white dark:bg-gray-800 text-body">
                  {videos.length > 0 ? `📚 Choose from saved videos (${videos.length})` : "No saved videos yet"}
                </option>
                {videos.map((video) => (
                  <option key={video.url} value={video.url} className="bg-white dark:bg-gray-800 text-body">
                    {video.title}
                  </option>
                ))}
              </select>
            </div>

            {/* URL Input */}
            <input
              id={videoId}
              type="text"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder={videos.length > 0 ? "Or paste a new YouTube URL" : "Paste YouTube video URL"}
              maxLength={2048}
              className="w-full glass text-sm p-3 rounded-lg border border-borderDim focus:border-primary focus:outline-none text-body placeholder:text-gray-400"
            />

            {/* Title Display */}
            <div className="flex items-center gap-2 min-h-[20px]">
              {isFetchingTitle ? (
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Loader2 size={12} className="animate-spin" />
                  Fetching title...
                </div>
              ) : videoTitle ? (
                <div className="flex items-center gap-1.5 text-xs text-primary min-w-0" data-testid="video-title">
                  <Youtube size={12} className="shrink-0" />
                  <span className="truncate">{videoTitle}</span>
                </div>
              ) : (
                <p className="text-xs text-gray-400">
                  Paste any YouTube video link to use as your alarm sound
                </p>
              )}
            </div>
          </div>

          {/* Label Input */}
          <div className="space-y-2">
            <label htmlFor={labelId} className="text-xs font-medium text-gray-500 uppercase tracking-wider">Label</label>
            <input
              id={labelId}
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={suggestedLabel}
              maxLength={50}
              className="w-full glass text-sm p-3 rounded-lg border border-borderDim focus:border-primary focus:outline-none text-body placeholder:text-gray-400"
            />
          </div>

        </div>

        {/* Footer */}
        <div className="p-5 pt-4 border-t border-borderDim">
          <button
            onClick={handleSave}
            className="w-full bg-primary hover:bg-primary-light text-white font-medium py-3.5 rounded-xl shadow-md shadow-primary/20 transition-all active:scale-[0.98]"
          >
            {isEditing ? 'Save Changes' : 'Set Alarm'}
          </button>
        </div>

      </div>
    </div>
  );
});

export default AddAlarmModal;
