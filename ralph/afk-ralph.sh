#!/bin/bash
# afk-ralph.sh - Away From Keyboard continuous loop
# ==================================================
# Runs the Ralph loop continuously until all tasks complete or error.
# Use this when you want to step away and let Claude work autonomously.
#
# Usage: ./ralph/afk-ralph.sh [--max-iterations N]
#
# Options:
#   --max-iterations N   Stop after N iterations (default: 50)
#
# Prerequisites:
#   - Claude Code CLI installed and authenticated
#   - Project initialized (run from project root)
#   - RECOMMENDED: Run in Docker sandbox for safety
#
# Safety Notes:
#   - Script will stop on repeated failures
#   - All changes are committed, can rollback via git
#   - Check ralph/afk-log.txt for detailed history

set -e

PROJECT_ROOT=$(pwd)
PROGRESS_FILE="$PROJECT_ROOT/ralph/progress.txt"
TASKS_FILE="$PROJECT_ROOT/ralph/tasks.json"
LOG_FILE="$PROJECT_ROOT/ralph/afk-log.txt"
MAX_ITERATIONS=50
CONSECUTIVE_FAILURES=0
MAX_CONSECUTIVE_FAILURES=3

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --max-iterations)
            MAX_ITERATIONS="$2"
            shift 2
            ;;
        *)
            echo "Unknown option: $1"
            exit 1
            ;;
    esac
done

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

log() {
    local msg="[$(date '+%Y-%m-%d %H:%M:%S')] $1"
    echo -e "$msg"
    echo "$msg" >> "$LOG_FILE"
}

echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  Ralph Loop - AFK Mode (Continuous)${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${YELLOW}Max iterations: $MAX_ITERATIONS${NC}"
echo -e "${YELLOW}Log file: $LOG_FILE${NC}"
echo ""

# Check prerequisites
if [ ! -f "$PROGRESS_FILE" ]; then
    echo -e "${RED}Error: progress.txt not found${NC}"
    exit 1
fi

if [ ! -f "$TASKS_FILE" ]; then
    echo -e "${RED}Error: tasks.json not found${NC}"
    exit 1
fi

# Initialize log
echo "=== AFK Ralph Session Started ===" >> "$LOG_FILE"
log "Max iterations: $MAX_ITERATIONS"

# Main loop
ITERATION=0
while [ $ITERATION -lt $MAX_ITERATIONS ]; do
    ITERATION=$((ITERATION + 1))

    echo ""
    echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"
    echo -e "${CYAN}  Iteration $ITERATION / $MAX_ITERATIONS${NC}"
    echo -e "${CYAN}═══════════════════════════════════════════════════════${NC}"

    # Check for remaining tasks
    REMAINING=$(grep -c "^\[ \]" "$PROGRESS_FILE" || echo "0")
    COMPLETED=$(grep -c "^\[X\]" "$PROGRESS_FILE" || echo "0")
    BLOCKED=$(grep -c "^\[!\]" "$PROGRESS_FILE" || echo "0")

    log "Iteration $ITERATION: $COMPLETED completed, $REMAINING remaining, $BLOCKED blocked"

    if [ "$REMAINING" -eq 0 ]; then
        log "All tasks complete!"
        echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
        echo -e "${GREEN}  All tasks complete! 🎉${NC}"
        echo -e "${GREEN}═══════════════════════════════════════════════════════${NC}"
        exit 0
    fi

    # Find next pending task
    NEXT_TASK=$(grep -E "^\[ \]" "$PROGRESS_FILE" | head -1 | sed 's/\[ \] //')
    TASK_ID=$(echo "$NEXT_TASK" | cut -d' ' -f1)

    log "Starting task: $NEXT_TASK"
    echo -e "${GREEN}Task: $NEXT_TASK${NC}"

    # Build the prompt
    PROMPT="You are continuing the Infinite Cinema project build in AFK mode.

Read ralph/progress.txt and ralph/tasks.json to understand current state.

Your current task is: $NEXT_TASK

Instructions:
1. Read the task details from tasks.json for task $TASK_ID
2. Read any reference_docs specified in the task
3. Implement the task according to acceptance_criteria
4. Run type check (npx tsc --noEmit), lint (npm run lint), and build (npm run build)
5. If all checks pass:
   - Update progress.txt: change '[ ]' to '[X]' for this task
   - Commit with message: 'feat($TASK_ID): <task title>'
6. If checks fail:
   - Fix the issues and retry
   - If you cannot fix after 3 attempts, mark as [!] (blocked)

IMPORTANT: Complete ONLY this task, then stop. The loop will continue automatically."

    # Run Claude and capture exit code
    set +e
    claude --print "$PROMPT"
    EXIT_CODE=$?
    set -e

    if [ $EXIT_CODE -ne 0 ]; then
        CONSECUTIVE_FAILURES=$((CONSECUTIVE_FAILURES + 1))
        log "ERROR: Claude exited with code $EXIT_CODE (failure $CONSECUTIVE_FAILURES/$MAX_CONSECUTIVE_FAILURES)"

        if [ $CONSECUTIVE_FAILURES -ge $MAX_CONSECUTIVE_FAILURES ]; then
            log "Too many consecutive failures. Stopping."
            echo -e "${RED}═══════════════════════════════════════════════════════${NC}"
            echo -e "${RED}  Stopped: $MAX_CONSECUTIVE_FAILURES consecutive failures${NC}"
            echo -e "${RED}═══════════════════════════════════════════════════════${NC}"
            exit 1
        fi
    else
        CONSECUTIVE_FAILURES=0
        log "Task iteration completed successfully"
    fi

    # Brief pause between iterations
    sleep 2
done

log "Max iterations ($MAX_ITERATIONS) reached"
echo -e "${YELLOW}═══════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}  Max iterations reached. Run again to continue.${NC}"
echo -e "${YELLOW}═══════════════════════════════════════════════════════${NC}"
