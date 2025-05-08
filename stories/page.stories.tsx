// Add a type declaration for window.BloopAPI
declare global {
  interface Window {
    BloopAPI?: {
      foo: string;
      ping: () => Promise<string>;
      watchDirectory: (dirPath: string) => Promise<string>;
      onDirectoryUpdate: (callback: (data: { event: string; filePath: string }) => void) => void;
      selectDirectory: () => Promise<string>;
    };
  }
}

import React, { useEffect, useState } from 'react';
import Home from '../frontend/app/page';
import type { Meta, StoryObj } from '@storybook/react';

// Store the callback for onDirectoryUpdate
let onDirectoryUpdateCallback: ((data: { event: string; filePath: string }) => void) | null = null;
let isWatching = false;

// Mock BloopAPI for Storybook
if (typeof window !== 'undefined') {
  window.BloopAPI = {
    foo: 'bar',
    ping: async () => 'pong',
    watchDirectory: async (dirPath) => {
      isWatching = true;
      return `Watching ${dirPath}`;
    },
    onDirectoryUpdate: (callback) => {
      onDirectoryUpdateCallback = callback;
    },
    selectDirectory: async () => '/mock/path',
  };
}

const meta: Meta<typeof Home> = {
  title: 'App/Page',
  component: Home,
};
export default meta;

type Story = StoryObj<typeof Home>;

export const Default: Story = {
  render: () => {
    useEffect(() => {
      // Only start simulating events if we're watching and have a callback
      const interval = setInterval(() => {
        if (isWatching && onDirectoryUpdateCallback) {
          onDirectoryUpdateCallback({ event: 'add', filePath: '/mock/path/file1.txt' });
          
          setTimeout(() => {
            onDirectoryUpdateCallback && onDirectoryUpdateCallback({ event: 'change', filePath: '/mock/path/file2.txt' });
          }, 500);
          
          setTimeout(() => {
            onDirectoryUpdateCallback && onDirectoryUpdateCallback({ event: 'unlink', filePath: '/mock/path/file3.txt' });
          }, 1000);
          
          // Clear the interval after triggering events
          clearInterval(interval);
        }
      }, 500); // Check every 500ms if watching has started
      
      return () => clearInterval(interval);
    }, []);
    
    return <Home />;
  },
}; 