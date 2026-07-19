import React, { useState, useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, Settings, FileText, Bot, Sparkles, 
  Bell, X, Check, CheckSquare, Briefcase, Clock, DollarSign 
} from 'lucide-react';

const navItemClass = ({ isActive }) =>
  `group flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 relative ${
    isActive
      ? 'bg-gradient-to-r from-blue-500/20 to-cyan-500/20 text-white shadow-lg shadow-blue-500/10'
      : 'text-neutral-400 hover:text-white hover:bg-white/5 hover:translate-x-1'
  }`;

export default function Sidebar() {
  const [unreadJobs, setUnreadJobs] = useState([]);
  const [showPopover, setShowPopover] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    // 1. Fetch initial unread jobs
    const fetchUnread = async () => {
      try {
        if (window.api && window.api.getUnreadViableJobs) {
          const jobs = await window.api.getUnreadViableJobs();
          setUnreadJobs(jobs || []);
        }
      } catch (err) {
        console.error('Error loading initial unread jobs:', err);
      }
    };

    fetchUnread();

    // 2. Subscribe to real-time additions
    if (window.api && window.api.onJobViable) {
      const unsubscribe = window.api.onJobViable((newJob) => {
        setUnreadJobs((prev) => {
          // Prevent duplicates in real-time UI list
          if (prev.some(j => j.id === newJob.id)) return prev;
          return [newJob, ...prev];
        });
      });
      return () => {
        if (unsubscribe) unsubscribe();
      };
    }
  }, []);

  // Handle clicking outside the popover to close it
  useEffect(() => {
    function handleClickOutside(event) {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setShowPopover(false);
      }
    }
    if (showPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showPopover]);

  const handleMarkAllRead = async () => {
    try {
      if (window.api && window.api.markAllJobsAsRead) {
        await window.api.markAllJobsAsRead();
        setUnreadJobs((prev) => prev.map((j) => ({ ...j, isRead: true })));
      }
    } catch (err) {
      console.error('Error marking all as read:', err);
    }
  };

  const handleMarkJobRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      if (window.api && window.api.markJobAsRead) {
        await window.api.markJobAsRead(id);
        setUnreadJobs((prev) =>
          prev.map((j) => (j.id === id ? { ...j, isRead: true } : j))
        );
      }
    } catch (err) {
      console.error('Error marking job as read:', err);
    }
  };

  const handleJobClick = (job) => {
    setSelectedJob(job);
    setShowPopover(false);
  };

  const handleCloseModal = async () => {
    if (selectedJob) {
      const id = selectedJob.id;
      setSelectedJob(null);
      // Mark as read when closing the modal view
      await handleMarkJobRead(id);
    }
  };

  const unreadCount = unreadJobs.filter((j) => !j.isRead).length;
  const latestUnreadId = unreadJobs.find((j) => !j.isRead)?.id;

  return (
    <aside className="w-72 h-full border-r border-white/10 bg-gradient-to-b from-neutral-950/80 to-neutral-950/60 backdrop-blur-xl p-6 flex flex-col relative z-40">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight bg-gradient-to-r from-white to-neutral-300 bg-clip-text text-transparent">
              AI Automation
            </div>
          </div>
        </div>
        <div className="text-xs text-neutral-500 ml-10">
          Automate product pages at scale
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        <div className="text-[10px] uppercase tracking-wider text-neutral-600 font-semibold px-3 mb-3 flex items-center gap-2">
          <Sparkles className="w-3 h-3" />
          Main Menu
        </div>
        
        <NavLink to="/dashboard" className={navItemClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-gradient-to-b from-blue-500 to-purple-500 rounded-r-full" />
              )}
              <LayoutDashboard className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Dashboard</span>
            </>
          )}
        </NavLink>

        <NavLink to="/product-page-generator" className={navItemClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-gradient-to-b from-blue-500 to-purple-500 rounded-r-full" />
              )}
              <FileText className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Product Generator</span>
            </>
          )}
        </NavLink>

        {/* Real-time Notifications Popover Trigger */}
        <div className="relative">
          <button 
            onClick={() => setShowPopover(!showPopover)}
            className="group w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-all duration-200 relative text-neutral-400 hover:text-white hover:bg-white/5 hover:translate-x-1"
          >
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Notifications</span>
            </div>
            {unreadCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white shadow-lg shadow-red-500/30 animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Floating Notifications Popover */}
          {showPopover && (
            <div 
              ref={popoverRef}
              className="absolute left-full ml-4 top-0 z-50 w-[420px] bg-neutral-900 border border-white/10 rounded-xl shadow-2xl backdrop-blur-xl flex flex-col max-h-[480px] overflow-hidden text-neutral-200"
            >
              {/* Popover Header */}
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-neutral-950/40">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">Viable Jobs</span>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-400 border border-purple-500/20 text-[10px] font-semibold">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button 
                    onClick={handleMarkAllRead}
                    className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              {/* Popover Body (List of Jobs) */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5 divide-y divide-white/5 max-h-[360px] custom-scrollbar">
                {unreadJobs.length === 0 ? (
                  <div className="py-8 text-center text-sm text-neutral-500">
                    No viable jobs found.
                  </div>
                ) : (
                  unreadJobs.map((job) => {
                    const isLatestUnread = job.id === latestUnreadId;
                    const itemStyle = job.isRead 
                      ? "opacity-45 hover:opacity-75 bg-neutral-950/15" 
                      : isLatestUnread 
                        ? "bg-gradient-to-r from-purple-900/15 to-transparent border border-purple-500/40 shadow-[0_0_15px_rgba(147,51,234,0.15)] ring-1 ring-purple-500/30 scale-[1.01] transition-transform duration-300"
                        : "bg-transparent hover:bg-white/5";

                    return (
                      <div 
                        key={job.id}
                        onClick={() => handleJobClick(job)}
                        className={`p-3 rounded-lg cursor-pointer transition-all duration-200 flex items-start gap-3 group relative text-left ${itemStyle}`}
                      >
                        <div className="flex-grow min-w-0">
                          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                            <span className={`text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded ${
                              job.niche === 'Scraping' 
                                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/10' 
                                : 'bg-purple-500/20 text-purple-400 border border-purple-500/10'
                            }`}>
                              {job.niche}
                            </span>
                            <span className="text-[10px] text-neutral-500 font-mono">
                              {job.platform !== 'None' ? job.platform : 'Manual'}
                            </span>
                            {!job.isRead && (
                              isLatestUnread ? (
                                <span className="ml-auto text-[8px] bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-extrabold px-1.5 py-0.5 rounded shadow-sm shadow-purple-500/20 animate-pulse flex-shrink-0">
                                  LATEST
                                </span>
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 ml-auto flex-shrink-0" />
                              )
                            )}
                          </div>
                          <h4 className="text-xs font-bold text-white truncate group-hover:text-blue-400 transition-colors">
                            {job.jobTitle}
                          </h4>
                          <p className="text-[10px] text-neutral-400 mt-1 flex items-center gap-1">
                            <DollarSign className="w-3 h-3 text-emerald-500" />
                            <span>{job.budget}</span>
                            <span>•</span>
                            <Clock className="w-3 h-3" />
                            <span>{new Date(job.createdAt).toLocaleDateString()}</span>
                          </p>
                        </div>
                        {!job.isRead ? (
                          <button 
                            onClick={(e) => handleMarkJobRead(job.id, e)}
                            className="text-neutral-500 hover:text-white p-1 hover:bg-white/10 rounded transition-colors self-center flex-shrink-0"
                            title="Mark as read"
                          >
                            <Check className="w-3.5 h-3.5 text-neutral-400 hover:text-emerald-400" />
                          </button>
                        ) : (
                          <div className="p-1 self-center flex-shrink-0">
                            <Check className="w-3.5 h-3.5 text-neutral-600" />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="my-4 border-t border-white/5" />

        <div className="text-[10px] uppercase tracking-wider text-neutral-600 font-semibold px-3 mb-3">
          System
        </div>

        <NavLink to="/settings" className={navItemClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-gradient-to-b from-blue-500 to-purple-500 rounded-r-full" />
              )}
              <Settings className="w-4 h-4 group-hover:scale-110 group-hover:rotate-90 transition-all duration-300" />
              <span className="font-medium">Settings</span>
            </>
          )}
        </NavLink>
      </nav>

      {/* Footer */}
      <div className="mt-auto pt-4 border-t border-white/5">
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/5">
          <div className="text-[10px] text-neutral-500">Version</div>
          <div className="text-xs font-mono text-neutral-400">v0.1.0</div>
        </div>
      </div>

      {/* Quick-View Detailed Job Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-neutral-900 border border-white/10 rounded-xl max-w-2xl w-full max-h-[80vh] flex flex-col text-neutral-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-white/10 bg-neutral-950/30 flex items-start justify-between gap-4 text-left">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className={`text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded ${
                    selectedJob.niche === 'Scraping' 
                      ? 'bg-blue-500/20 text-blue-400 border border-blue-500/10' 
                      : 'bg-purple-500/20 text-purple-400 border border-purple-500/10'
                  }`}>
                    {selectedJob.niche} Niche
                  </span>
                  {selectedJob.platform && selectedJob.platform !== 'None' && (
                    <span className="text-[10px] bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded border border-white/5 font-mono">
                      Platform: {selectedJob.platform}
                    </span>
                  )}
                  {selectedJob.tool && selectedJob.tool !== 'None' && (
                    <span className="text-[10px] bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded border border-white/5 font-mono">
                      Tool: {selectedJob.tool}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white leading-snug">
                  {selectedJob.jobTitle}
                </h3>
              </div>
              <button 
                onClick={handleCloseModal}
                className="text-neutral-400 hover:text-white p-1 hover:bg-white/5 rounded-lg transition-colors flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[50vh] custom-scrollbar text-left">
              {/* Metadata Badges */}
              <div className="grid grid-cols-2 gap-3 bg-white/5 p-4 rounded-xl border border-white/5">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="text-[10px] text-neutral-500 uppercase tracking-wider">Estimated Budget</div>
                    <div className="text-sm font-bold text-white font-mono">{selectedJob.budget}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-400" />
                  <div>
                    <div className="text-[10px] text-neutral-500 uppercase tracking-wider">Evaluated On</div>
                    <div className="text-sm font-bold text-white">
                      {new Date(selectedJob.createdAt).toLocaleDateString()} {new Date(selectedJob.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Description Section */}
              <div>
                <h4 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  Job Description
                </h4>
                <div className="text-sm text-neutral-300 whitespace-pre-wrap leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5 max-h-[300px] overflow-y-auto">
                  {selectedJob.jobDescription}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-white/10 bg-neutral-950/30 flex justify-end gap-3">
              <button 
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-medium text-xs transition-colors"
              >
                Dismiss & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}