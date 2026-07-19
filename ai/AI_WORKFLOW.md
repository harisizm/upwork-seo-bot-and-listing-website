# AI Workflow

## General Steps

### Step 1
Analyze repository.

### Step 2
Generate implementation plan.

### Step 3
Review plan manually.

### Step 4
Execute feature implementation.

### Step 5
Review generated code.

### Step 6
Run tests.

### Step 7
Document decisions.

### Step 8
Update handoff files.

---

## Workflow Phases

### Phase 1: Planning
**Prompt:**
```text
Analyze repository. Do not write code. Create implementation plan.
```

### Phase 2: Review
Review the generated implementation plan manually.

### Phase 3: Build
**Prompt:**
```text
Implement step 1 only. Show affected files first.
```

### Phase 4: Verify
**Prompt:**
```text
Review your own changes. Identify risks. Identify bugs.
```

### Phase 5: Document
**Task:**
Update:
- `HANDOFF.md`
- `SESSION_LOG.md`
- `DECISIONS.md`
