import React, { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import FileTree from '../frontend/app/components/FileTree';
import { apiService } from '../frontend/app/services/api';


// Component wrapper to handle mocking with proper isolation
const FileTreeWrapper: React.FC<{ 
  watchedDir: string | null; 
  mockFiles?: any[];
  mockFolders?: any[];
  storyKey?: string; // Force re-render key
}> = ({ watchedDir, mockFiles, mockFolders, storyKey }) => {
  useEffect(() => {
    // Create isolated mocks for this story instance
    const isolatedMockService = {
      getFiles: async () => mockFiles || [],
      getFolders: async () => mockFolders || []
    };
    
    // Apply the mocks
    apiService.getFiles = isolatedMockService.getFiles;
    apiService.getFolders = isolatedMockService.getFolders;
  }, [mockFiles, mockFolders, storyKey]);

  // Use storyKey to force component re-mount when switching stories
  return <FileTree key={storyKey} watchedDir={watchedDir} />;
};

const meta: Meta<typeof FileTreeWrapper> = {
  title: 'Components/FileTree',
  component: FileTreeWrapper,
  parameters: {
    layout: 'padded',
    backgrounds: {
      default: 'dark',
      values: [
        { name: 'dark', value: '#1a1a1a' },
        { name: 'light', value: '#ffffff' }
      ]
    }
  },
  argTypes: {
    watchedDir: {
      control: 'text',
      description: 'The directory path being watched'
    },
    mockFiles: {
      control: 'object',
      description: 'Mock file data for the story'
    },
    mockFolders: {
      control: 'object', 
      description: 'Mock folder data for the story'
    },
    storyKey: {
      control: false,
      description: 'Unique key to force component re-render'
    }
  }
};

export default meta;
type Story = StoryObj<typeof FileTreeWrapper>;

export const Default: Story = {
  args: {
    storyKey: 'default-story',
    watchedDir: '/Users/john/Documents',
    mockFiles: [
      {
        id: 1,
        folder_id: 1,
        file_name: 'project-proposal.pdf',
        file_hash: 'hash123',
        file_summary: 'A comprehensive project proposal for the new web application',
        directory: '/documents/projects'
      },
      {
        id: 2,
        folder_id: 1,
        file_name: 'meeting-notes.docx',
        file_hash: 'hash456',
        file_summary: 'Weekly team meeting notes with action items',
        directory: '/documents/projects'
      },
      {
        id: 3,
        folder_id: 2,
        file_name: 'profile-pic.jpg',
        file_hash: 'hash789',
        file_summary: 'Professional headshot for company directory',
        directory: '/documents/personal'
      },
      {
        id: 4,
        folder_id: 2,
        file_name: 'resume.pdf',
        file_hash: 'hash101',
        file_summary: 'Updated resume with recent work experience',
        directory: '/documents/personal'
      }
    ],
    mockFolders: [
      {
        id: 1,
        folder_name: 'Projects',
        folder_path: '/documents/projects',
        file_count: 2
      },
      {
        id: 2,
        folder_name: 'Personal',
        folder_path: '/documents/personal',
        file_count: 2
      }
    ]
  }
};

export const NoDirectorySelected: Story = {
  args: {
    storyKey: 'no-directory-story',
    watchedDir: null,
    mockFiles: [],
    mockFolders: []
  }
};

export const EmptyDirectory: Story = {
  args: {
    storyKey: 'empty-directory-story',
    watchedDir: '/Users/john/EmptyFolder',
    mockFiles: [], // Explicitly empty
    mockFolders: [] // Explicitly empty
  }
};

export const LongDirectoryPath: Story = {
  args: {
    storyKey: 'long-path-story',
    watchedDir: '/Users/john/Documents/Projects/WebDevelopment/ReactApps/MyAwesomeProject/src/components',
    mockFiles: [
      {
        id: 1,
        folder_id: 1,
        file_name: 'Button.tsx',
        file_hash: 'hash1',
        file_summary: 'Reusable button component',
        directory: '/Users/john/Documents/Projects/WebDevelopment/ReactApps/MyAwesomeProject/src/components'
      }
    ],
    mockFolders: [
      {
        id: 1,
        folder_name: 'components',
        folder_path: '/Users/john/Documents/Projects/WebDevelopment/ReactApps/MyAwesomeProject/src/components',
        file_count: 1
      }
    ]
  }
};

export const SingleFolder: Story = {
  args: {
    storyKey: 'single-folder-story',
    watchedDir: '/Users/john/SingleFolder',
    mockFiles: [
      {
        id: 1,
        folder_id: 1,
        file_name: 'important-document.pdf',
        file_hash: 'hash1',
        file_summary: 'A very important document that needs attention',
        directory: '/Users/john/SingleFolder'
      },
      {
        id: 2,
        folder_id: 1,
        file_name: 'notes.txt',
        file_hash: 'hash2',
        file_summary: 'Quick notes and reminders',
        directory: '/Users/john/SingleFolder'
      }
    ],
    mockFolders: [
      {
        id: 1,
        folder_name: 'SingleFolder',
        folder_path: '/Users/john/SingleFolder',
        file_count: 2
      }
    ]
  }
};

export const ManyFolders: Story = {
  args: {
    storyKey: 'many-folders-story',
    watchedDir: '/Users/john/ManyFolders',
    mockFiles: Array.from({ length: 8 }, (_, i) => [
      {
        id: (i + 1) * 10,
        folder_id: i + 1,
        file_name: `document1.txt`,
        file_hash: `hash${i + 1}0`,
        file_summary: `Document 1 in Folder ${i + 1}`,
        directory: `/Users/john/ManyFolders/Folder${i + 1}`
      },
      {
        id: (i + 1) * 10 + 1,
        folder_id: i + 1,
        file_name: `document2.txt`,
        file_hash: `hash${i + 1}1`,
        file_summary: `Document 2 in Folder ${i + 1}`,
        directory: `/Users/john/ManyFolders/Folder${i + 1}`
      }
    ]).flat(),
    mockFolders: Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      folder_name: `Folder ${i + 1}`,
      folder_path: `/Users/john/ManyFolders/Folder${i + 1}`,
      file_count: 2
    }))
  }
};

export const Interactive: Story = {
  render: () => {
    const [refreshCount, setRefreshCount] = React.useState(0);
    
    // Create isolated mock data that changes with refresh count
    const mockFiles = [
      {
        id: 1,
        folder_id: 1,
        file_name: `dynamic-file-${refreshCount}.txt`,
        file_hash: `hash${refreshCount}`,
        file_summary: `This file was refreshed ${refreshCount} times`,
        directory: '/Users/john/Interactive'
      }
    ];
    
    const mockFolders = [
      {
        id: 1,
        folder_name: 'Interactive',
        folder_path: '/Users/john/Interactive',
        file_count: 1
      }
    ];

    return (
      <div>
        <div style={{ 
          marginBottom: '16px', 
          padding: '12px', 
          background: '#333', 
          borderRadius: '6px',
          color: '#fff'
        }}>
          <p style={{ margin: '0 0 8px 0', fontSize: '14px' }}>
            Interactive Demo: Click refresh button in FileTree to see dynamic content
          </p>
          <p style={{ margin: 0, fontSize: '12px', color: '#888' }}>
            Refresh count: {refreshCount}
          </p>
          <button 
            onClick={() => setRefreshCount(prev => prev + 1)}
            style={{
              marginTop: '8px',
              padding: '4px 8px',
              background: '#50fa7b',
              color: '#222',
              border: 'none',
              borderRadius: '4px',
              fontSize: '12px',
              cursor: 'pointer'
            }}
          >
            Force Update Story
          </button>
        </div>
        <FileTreeWrapper 
          storyKey={`interactive-story-${refreshCount}`}
          watchedDir="/Users/john/Interactive"
          mockFiles={mockFiles}
          mockFolders={mockFolders}
        />
      </div>
    );
  }
};