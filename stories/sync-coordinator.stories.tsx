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
    <div style={{ 
      fontFamily: 'monospace', 
      background: '#1a1a1a', 
      color: '#fff', 
      padding: '20px',
      minHeight: '600px'
    }}>
      <h2 style={{ color: '#8be9fd', marginBottom: '20px' }}>
        SyncCoordinator Demo
      </h2>
      
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <button
            onClick={handleBatchFileChanges}
            style={{
              padding: '8px 16px',
              borderRadius: '4px',
              background: '#50fa7b',
              color: '#222',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Simulate Batch File Changes
          </button>
          
          <button
            onClick={handleInitialSync}
            disabled={isInitialSyncRunning}
            style={{
              padding: '8px 16px',
              borderRadius: '4px',
              background: isInitialSyncRunning ? '#666' : '#ff79c6',
              color: '#222',
              border: 'none',
              cursor: isInitialSyncRunning ? 'not-allowed' : 'pointer'
            }}
          >
            {isInitialSyncRunning ? 'Initial Sync Running...' : 'Trigger Initial Sync'}
          </button>
          
          <button
            onClick={clearLogs}
            style={{
              padding: '8px 16px',
              borderRadius: '4px',
              background: '#444',
              color: '#fff',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Clear Logs
          </button>
        </div>
        
        <div style={{ 
          display: 'flex', 
          gap: '20px', 
          fontSize: '12px',
          marginBottom: '16px'
        }}>
          <div style={{ color: '#8be9fd' }}>
            Queue Size: <span style={{ color: '#fff' }}>{queueSize}</span>
          </div>
          <div style={{ color: '#ff79c6' }}>
            Initial Sync: <span style={{ color: '#fff' }}>
              {isInitialSyncRunning ? 'Running' : 'Idle'}
            </span>
          </div>
        </div>
      </div>

      <div style={{
        background: '#222',
        borderRadius: '8px',
        padding: '16px',
        maxHeight: '400px',
        overflowY: 'auto'
      }}>
        <h3 style={{ color: '#8be9fd', marginBottom: '12px' }}>
          Sync Activity Logs
        </h3>
        {logs.length === 0 ? (
          <div style={{ color: '#888', fontStyle: 'italic' }}>
            No activity yet. Click buttons above to simulate sync operations.
          </div>
        ) : (
          <div>
            {logs.map((log, index) => (
              <div
                key={index}
                style={{
                  fontSize: '11px',
                  marginBottom: '4px',
                  padding: '4px 8px',
                  background: '#333',
                  borderRadius: '3px',
                  color: log.includes('✨') ? '#50fa7b' : 
                        log.includes('📁') ? '#ff79c6' : 
                        log.includes('📝') ? '#8be9fd' : 
                        log.includes('✓') ? '#50fa7b' : '#fff'
                }}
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