#!/bin/bash
# ralph-once.sh - Human-in-the-Loop (HITL) single iteration
# ============================================================
# Runs one cycle of the Ralph loop and exits for review.
# Use this when you want to watch each iteration before continuing.
#
# Usage: ./ralph/ralph-once.sh
#
# Prerequisites:
#   - Claude Code CLI installed and authenticated
#   - Project initialized (run from project root)

set -e

PROJECT_ROOT=$(pwd)
PROGRESS_FILE="$PROJECT_ROOT/ralph/progress.txt"
TASKS_FILE="$PROJECT_ROOT/ralph/tasks.json"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Ralph Loop - Single Iteration (HITL Mode)${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo ""

# Check prerequisites
if [ ! -f "$PROGRESS_FILE" ]; then
    echo -e "${RED}Error: progress.txt not found at $PROGRESS_FILE${NC}"
    exit 1
fi

if [ ! -f "$TASKS_FILE" ]; then
    echo -e "${RED}Error: tasks.json not found at $TASKS_FILE${NC}"
    exit 1
fi

# Show current progress
echo -e "${YELLOW}Current Progress:${NC}"
grep -E "^\[.\]" "$PROGRESS_FILE" | head -20
echo ""

# Find next pending task
NEXT_TASK=$(grep -E "^\[ \]" "$PROGRESS_FILE" | head -1 | sed 's/\[ \] //')
if [ -z "$NEXT_TASK" ]; then
    echo -e "${GREEN}All tasks complete! 🎉${NC}"
    exit 0
fi

echo -e "${GREEN}Next task: $NEXT_TASK${NC}"
echo ""

# Extract task ID
TASK_ID=$(echo "$NEXT_TASK" | cut -d' ' -f1)

# Build the prompt
PROMPT="You are continuing the Infinite Cinema project build.

Read ralph/progress.txt and ralph/tasks.json to understand current state.

Your current task is: $NEXT_TASK

Instructions:
1. Read the task details from tasks.json for task $TASK_ID
2. Read any reference_docs specified in the task
3. Implement the task according to acceptance_criteria
4. Run type check (npx tsc --noEmit), lint (npm run lint), and build (npm run build)
5. If all pass, update progress.txt: change '[ ]' to '[X]' for this task
6. Commit your changes with message: 'feat($TASK_ID): <task title>'

Do NOT proceed to the next task. Complete only this one task.
If you encounter blocking issues, mark the task as [!] in progress.txt and explain."

# Run Claude
echo -e "${BLUE}Starting Claude...${NC}"
echo ""

claude --print "$PROMPT"

echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}Iteration complete. Review the changes above.${NC}"
echo -e "${YELLOW}Run './ralph/ralph-once.sh' again for the next task.${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
