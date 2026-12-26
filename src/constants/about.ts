export interface ReleaseNote {
  version: string;
  date: string;
  highlights: string[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

/**
 * Update these fields with your real repository URL, license, and maintainer details
 * before building your production Docker image.
 */
export const ABOUT_INFO = {
  appName: 'JSON Workbench',
  version: '1.0.0',
  editionLabel: 'Open source',
  tagline: 'A browser-based JSON editor, viewer, comparator, and HTTP tester.',
  githubUrl: 'https://github.com/your-username/json-workbench',
  licenseName: 'MIT License',
  licenseText: `MIT License

Copyright (c) 2026 JSON Workbench Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.`,
  developerName: 'Your-Developer-Name',
  developerUrl: 'https://github.com/your-username',
  releaseNotes: [
    {
      version: '1.0.0',
      date: '2026-12-26',
      highlights: [
        'Added Rocky Linux 9 multi-stage Dockerfile, read-only Docker Compose config, and English deployment README.',
        'Added About dialog with repository, license, release notes, FAQ, and developer links.',
        'Upgraded JSON error location detection to an exact RFC 8259 parser for accurate line and column reporting.',
        'Added collapsible Collections sidebar with Postman v2.1, Insomnia v4, and Workbench JSON import/export.',
        'Added multi-session tabs, double-click/double-tap rename, Insomnia-style HTTP request bar, and URL fragment sharing.',
      ],
    },
  ] as ReleaseNote[],
  faq: [
    {
      question: 'Where are my JSON files and sessions saved?',
      answer:
        'Everything is cached locally in your browser localStorage. No database or writable server filesystem is needed, making it ideal for read-only staging containers.',
    },
    {
      question: 'How does "Send to URL" work on a read-only server?',
      answer:
        'Your JSON is compressed directly into the URL hash fragment (#data= or #compare=). Browsers never transmit the # fragment to the server.',
    },
    {
      question: 'Why did my HTTP request fail with CORS or Mixed Content?',
      answer:
        'Requests are sent directly from your browser via fetch(). Target APIs must allow CORS, and HTTPS deployments block plain http:// requests due to browser mixed-content rules.',
    },
    {
      question: 'Can I customize the GitHub and Developer links here?',
      answer:
        'Yes. Edit src/constants/about.ts and rebuild the Docker image to update the app version, repository link, license, developer credit, release notes, and FAQ.',
    },
  ] as FaqItem[],
} as const;
