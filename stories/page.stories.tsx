// Add a type declaration for window.BloopAPI
declare global {
  interface Window {
    BloopAPI?: {
      ping: () => Promise<string>;
      watchDirectory: (dirPath: string) => Promise<string>;
      onFileChangesBatch: (callback: (data: { changes: Array<{ event: string; filePath: string }> }) => void) => () => void;
      onDirectoryScanComplete: (callback: (data: { dirPath: string }) => void) => () => void;
      selectDirectory: () => Promise<string>;
      getDefaultWatchedDir: () => Promise<string | null>;
      syncFile: (filePath: string, fileName: string, folderId: number, userId: number) => Promise<any>;
    };
  }
}

import React, { useEffect, useState } from 'react';
import Home from '../frontend/app/page';
import type { Meta, StoryObj } from '@storybook/react';
import { apiService } from '../frontend/app/services/api';

// Store callbacks for file change events
let onFileChangesBatchCallback: ((data: { changes: Array<{ event: string; filePath: string }> }) => void) | null = null;
let onDirectoryScanCompleteCallback: ((data: { dirPath: string }) => void) | null = null;
let isWatching = false;

// Mock API service for Storybook
const mockApiService = {
  getFiles: async () => [
    {
      id: 1,
      folder_id: 1,
      file_name: 'document1.pdf',
      file_hash: 'hash1',
      file_summary: 'Sample document',
      directory: '/mock/path'
    }
  ],
  getFolders: async () => [
    {
      id: 1,
      folder_name: 'MockFolder',
      folder_path: '/mock/path',
      file_count: 1
    }
  ],
  createFolderIfNotExists: async (name: string, path: string, userId: number) => ({
    id: Math.floor(Math.random() * 1000),
    folder_name: name,
    folder_path: path,
    file_count: 0
  }),
  syncFile: async () => ({
    action: 'created',
    status: 'success'
  })
};

// Mock BloopAPI for Storybook
if (typeof window !== 'undefined') {
  window.BloopAPI = {
    ping: async () => 'pong',
    watchDirectory: async (dirPath) => {
      isWatching = true;
      return `Watching ${dirPath}`;
    },
    onFileChangesBatch: (callback) => {
      onFileChangesBatchCallback = callback;
      return () => {
        if (onFileChangesBatchCallback === callback) {
          onFileChangesBatchCallback = null;
        }
      };
    },
    onDirectoryScanComplete: (callback) => {
      onDirectoryScanCompleteCallback = callback;
      return () => {
        if (onDirectoryScanCompleteCallback === callback) {
          onDirectoryScanCompleteCallback = null;
        }
      };
    },
    selectDirectory: async () => '/mock/path',
    getDefaultWatchedDir: async () => null,
    syncFile: async (filePath, fileName, folderId, userId) => ({
      file_path: filePath,
      file_name: fileName,
      file_hash: 'mock-hash',
      folder_id: folderId,
      user_id: userId,
      file_size: 1024,
      last_modified: new Date().toISOString()
    })
  };

  // Mock the API service methods
  Object.assign(apiService, mockApiService);
}

const meta: Meta<typeof Home> = {
  title: 'App/Page',
  component: Home,
  parameters: {
    layout: 'fullscreen',
    backgrounds: {
      default: 'dark',
      values: [
        { name: 'dark', value: '#1a1a1a' },
        { name: 'light', value: '#ffffff' }
      ]
    }
  },
};
export default meta;

type Story = StoryObj<typeof Home>;

export const Default: Story = {
  render: () => {
    useEffect(() => {
      // Simulate batch file changes after watching starts
      const interval = setInterval(() => {
        if (isWatching && onFileChangesBatchCallback) {
          // Simulate batch of file changes
          onFileChangesBatchCallback({
            changes: [
              { event: 'add', filePath: '/mock/path/document1.pdf' },
              { event: 'addDir', filePath: '/mock/path/new-folder' },
              { event: 'change', filePath: '/mock/path/existing-file.txt' }
            ]
          });
          
          // Simulate directory scan completion
          setTimeout(() => {
            if (onDirectoryScanCompleteCallback) {
              onDirectoryScanCompleteCallback({ dirPath: '/mock/path' });
            }
          }, 1000);
          
          // Clear the interval after triggering events
          clearInterval(interval);
        }
      }, 1000); // Check every second if watching has started
      
      return () => clearInterval(interval);
    }, []);
    
    return <Home />;
  },
};

export const WithPreSelectedDirectory: Story = {
  render: () => {
    useEffect(() => {
      // Mock having a pre-selected directory
      if (window.BloopAPI) {
        window.BloopAPI.getDefaultWatchedDir = async () => '/mock/pre-selected/path';
      }
      
      // Override API service with richer data for this story
      const enhancedMockApiService = {
        ...mockApiService,
        getFiles: async () => [
          {
            id: 1,
            folder_id: 1,
            file_name: 'auto-detected.pdf',
            file_hash: 'hash1',
            file_summary: 'Automatically detected document',
            directory: '/mock/pre-selected/path'
          },
          {
            id: 2,
            folder_id: 2,
            file_name: 'existing-file.txt',
            file_hash: 'hash2', 
            file_summary: 'Pre-existing file in watched directory',
            directory: '/mock/pre-selected/path/auto-folder'
          }
        ],
        getFolders: async () => [
          {
            id: 1,
            folder_name: 'pre-selected',
            folder_path: '/mock/pre-selected/path',
            file_count: 1
          },
          {
            id: 2,
            folder_name: 'auto-folder',
            folder_path: '/mock/pre-selected/path/auto-folder',
            file_count: 1
          }
        ]
      };
      
      Object.assign(apiService, enhancedMockApiService);
      
      // Simulate file changes after component mounts and directory is loaded
      setTimeout(() => {
        if (onFileChangesBatchCallback) {
          onFileChangesBatchCallback({
            changes: [
              { event: 'add', filePath: '/mock/pre-selected/path/auto-detected.pdf' },
              { event: 'addDir', filePath: '/mock/pre-selected/path/auto-folder' }
            ]
          });
        }
      }, 1500);
      
      setTimeout(() => {
        if (onDirectoryScanCompleteCallback) {
          onDirectoryScanCompleteCallback({ dirPath: '/mock/pre-selected/path' });
        }
      }, 2000);
    }, []);
    
    return <Home />;
  },
};

export const HighVolumeChanges: Story = {
  render: () => {
    useEffect(() => {
      let changeCounter = 0;
      
      const simulateHighVolume = () => {
        if (isWatching && onFileChangesBatchCallback && changeCounter < 5) {
          const changes = Array.from({ length: 3 }, (_, i) => ({
            event: ['add', 'change', 'addDir'][i % 3],
            filePath: `/mock/path/batch-${changeCounter}-file-${i}.txt`
          }));
          
          onFileChangesBatchCallback({ changes });
          changeCounter++;
          
          setTimeout(simulateHighVolume, 1500);
        }
      };
      
      const interval = setInterval(() => {
        if (isWatching) {
          simulateHighVolume();
          clearInterval(interval);
        }
      }, 1000);
      
      return () => clearInterval(interval);
    }, []);
    
    return <Home />;
  },
}; 