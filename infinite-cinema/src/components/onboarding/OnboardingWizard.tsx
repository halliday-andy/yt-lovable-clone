'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { X, ArrowRight, ArrowLeft, Check } from 'lucide-react';

interface OnboardingWizardProps {
  onComplete: () => void;
  onSkip: () => void;
}

const steps = [
  {
    title: 'Welcome to Infinite Cinema',
    description: 'Transform your video library into an intelligent, searchable database.',
    content: (
      <div className="space-y-4">
        <p>Infinite Cinema uses AI to:</p>
        <ul className="list-disc list-inside space-y-2 text-muted-foreground">
          <li>Transcribe and analyze every moment in your videos</li>
          <li>Create searchable atoms with psychological insights</li>
          <li>Enable natural language search across your entire library</li>
          <li>Extract and edit clips with the Ghost Editor</li>
        </ul>
      </div>
    ),
  },
  {
    title: 'Upload Your Videos',
    description: 'Start by uploading videos from your library.',
    content: (
      <div className="space-y-4">
        <p>You can upload videos in two ways:</p>
        <ul className="list-disc list-inside space-y-2 text-muted-foreground">
          <li><strong>Single Upload:</strong> Upload one video with YouTube metadata</li>
          <li><strong>Bulk Upload:</strong> Upload multiple videos using CSV metadata</li>
        </ul>
        <p className="text-sm text-muted-foreground mt-4">
          Videos are stored as masters in S3 Glacier, with 480p proxies for fast AI processing.
        </p>
      </div>
    ),
  },
  {
    title: 'Build Your Cast List',
    description: 'Add people, places, and concepts that appear in your videos.',
    content: (
      <div className="space-y-4">
        <p>The Cast List helps with:</p>
        <ul className="list-disc list-inside space-y-2 text-muted-foreground">
          <li>Better speaker diarization during transcription</li>
          <li>Entity grounding across videos</li>
          <li>More accurate search results</li>
        </ul>
        <p className="text-sm text-muted-foreground mt-4">
          Add entities before processing videos for best results.
        </p>
      </div>
    ),
  },
  {
    title: 'Process & Search',
    description: 'Let AI analyze your videos, then search semantically.',
    content: (
      <div className="space-y-4">
        <p>The processing pipeline:</p>
        <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
          <li>Transcription with ElevenLabs</li>
          <li>Segmentation into narrative blocks</li>
          <li>Atomization with thought signatures</li>
          <li>Safety checks for copyright/brands</li>
          <li>Embedding generation for search</li>
        </ol>
        <p className="text-sm text-muted-foreground mt-4">
          Once processed, search with natural language like &ldquo;funny moment eating weird food&rdquo;
        </p>
      </div>
    ),
  },
  {
    title: "You're All Set!",
    description: 'Start building your intelligent video library.',
    content: (
      <div className="space-y-4 text-center">
        <div className="text-6xl">🎬</div>
        <p className="text-lg">Ready to get started?</p>
        <p className="text-muted-foreground">
          Head to the Upload page to add your first video, or explore the Cast List to add entities.
        </p>
      </div>
    ),
  },
];

export function OnboardingWizard({ onComplete, onSkip }: OnboardingWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep === steps.length - 1) {
      onComplete();
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const step = steps[currentStep];

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl p-8 relative">
        {/* Close Button */}
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-4 right-4"
          onClick={onSkip}
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Progress */}
        <div className="mb-8">
          <div className="flex gap-2 mb-4">
            {steps.map((_, index) => (
              <div
                key={index}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  index <= currentStep ? 'bg-primary' : 'bg-muted'
                }`}
              />
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Step {currentStep + 1} of {steps.length}
          </p>
        </div>

        {/* Content */}
        <div className="space-y-4 mb-8">
          <h2 className="text-3xl font-bold">{step.title}</h2>
          <p className="text-lg text-muted-foreground">{step.description}</p>
          <div className="pt-4">{step.content}</div>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={currentStep === 0}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <Button onClick={currentStep === steps.length - 1 ? onSkip : onSkip} variant="ghost">
            Skip Tutorial
          </Button>

          <Button onClick={handleNext}>
            {currentStep === steps.length - 1 ? (
              <>
                <Check className="mr-2 h-4 w-4" />
                Get Started
              </>
            ) : (
              <>
                Next
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </Card>
    </div>
  );
}
