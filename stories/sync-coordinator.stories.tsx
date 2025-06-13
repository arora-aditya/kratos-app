import React, { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { syncCoordinator } from '../frontend/app/services/sync-coordinator';

// Mock the window.BloopAPI for Storybook
declare global {
  interface Window {
    BloopAPI?: {
      syncFile: (filePath: string, fileName: string, folderId: number, userId: number) => Promise<any>;
    };
  }
}

// Component to demonstrate SyncCoordinator functionality
const SyncCoordinatorDemo: React.FC = () => {
  const [logs, setLogs] = useState<string[]>([]);
  const [queueSize, setQueueSize] = useState(0);
  const [isInitialSyncRunning, setIsInitialSyncRunning] = useState(false);

  useEffect(() => {
    // Mock BloopAPI
    window.BloopAPI = {
      syncFile: async (filePath: string, fileName: string, folderId: number, userId: number) => {
        // Simulate sync response
        return {
          file_path: filePath,
          file_name: fileName,
          file_hash: 'mock-hash-' + Math.random().toString(36).substr(2, 9),
          folder_id: folderId,
          user_id: userId,
          file_size: Math.floor(Math.random() * 100000),
          last_modified: new Date().toISOString(),
        };
      }
    };

    // Mock console.log to capture logs
    const originalLog = console.log;
    console.log = (...args) => {
      setLogs(prev => [...prev, args.join(' ')]);
      originalLog(...args);
    };

    // Update status periodically
    const interval = setInterval(() => {
      setQueueSize(syncCoordinator.getQueueSize());
      setIsInitialSyncRunning(syncCoordinator.isInitialSyncInProgress());
    }, 500);

    return () => {
      console.log = originalLog;
      clearInterval(interval);
    };
  }, []);

  const handleBatchFileChanges = async () => {
    const mockChanges = [
      { event: 'add', filePath: '/mock/path/document1.pdf' },
      { event: 'change', filePath: '/mock/path/document2.txt' },
      { event: 'addDir', filePath: '/mock/path/new-folder' },
      { event: 'add', filePath: '/mock/path/new-folder/nested-file.docx' },
      { event: 'unlink', filePath: '/mock/path/deleted-file.txt' }
    ];
    
    await syncCoordinator.handleFileChangesBatch(mockChanges);
  };

  const handleInitialSync = async () => {
    await syncCoordinator.handleInitialSync('/mock/watched/directory');
  };

  const clearLogs = () => {
    setLogs([]);
  };

  return (
    <div className="font-mono bg-gray-900 text-white p-5 min-h-[600px]">
      <h2 className="text-cyan mb-5">
        SyncCoordinator Demo
      </h2>
      
      <div className="mb-5">
        <div className="flex gap-3 mb-4">
          <button
            onClick={handleBatchFileChanges}
            className="px-4 py-2 rounded bg-green text-black border-none cursor-pointer"
          >
            Simulate Batch File Changes
          </button>
          
          <button
            onClick={handleInitialSync}
            disabled={isInitialSyncRunning}
            className={`px-4 py-2 rounded border-none text-black ${
              isInitialSyncRunning 
                ? 'bg-gray-600 cursor-not-allowed' 
                : 'bg-pink cursor-pointer'
            }`}
          >
            {isInitialSyncRunning ? 'Initial Sync Running...' : 'Trigger Initial Sync'}
          </button>
          
          <button
            onClick={clearLogs}
            className="px-4 py-2 rounded bg-gray-600 text-white border-none cursor-pointer"
          >
            Clear Logs
          </button>
        </div>
        
        <div className="flex gap-5 text-xs mb-4">
          <div className="text-cyan">
            Queue Size: <span className="text-white">{queueSize}</span>
          </div>
          <div className="text-pink">
            Initial Sync: <span className="text-white">
              {isInitialSyncRunning ? 'Running' : 'Idle'}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-gray-800 rounded-lg p-4 max-h-96 overflow-y-auto">
        <h3 className="text-cyan mb-3">
          Sync Activity Logs
        </h3>
        {logs.length === 0 ? (
          <div className="text-gray-500 italic">
            No activity yet. Click buttons above to simulate sync operations.
          </div>
        ) : (
          <div>
            {logs.map((log, index) => (
              <div
                key={index}
                className={`text-xs mb-1 py-1 px-2 bg-gray-700 rounded-sm ${
                  log.includes('✨') ? 'text-green' : 
                  log.includes('📁') ? 'text-pink' : 
                  log.includes('📝') ? 'text-cyan' : 
                  log.includes('✓') ? 'text-green' : 'text-white'
                }`}
              >
                {log}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const meta: Meta<typeof SyncCoordinatorDemo> = {
  title: 'Services/SyncCoordinator',
  component: SyncCoordinatorDemo,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof SyncCoordinatorDemo>;

export const Default: Story = {};

export const WithAutoTrigger: Story = {
  render: () => {
    const [SyncCoordinatorComponent, setSyncCoordinatorComponent] = useState<any>(null);
    
    useEffect(() => {
      // Auto-trigger sync operations for demonstration
      const timer = setTimeout(() => {
        // Simulate automatic file changes
        const autoChanges = [
          { event: 'add', filePath: '/auto/path/auto-file1.pdf' },
          { event: 'addDir', filePath: '/auto/path/auto-folder' },
          { event: 'change', filePath: '/auto/path/auto-file2.txt' }
        ];
        
        syncCoordinator.handleFileChangesBatch(autoChanges);
      }, 2000);
      
      setSyncCoordinatorComponent(<SyncCoordinatorDemo />);
      
      return () => clearTimeout(timer);
    }, []);
    
    return SyncCoordinatorComponent || <div>Loading...</div>;
  }
};