import * as vscode from 'vscode';
import { TaskStore } from './store';
import { TodoTreeProvider, TodoItem } from './tree';
import { scanWorkspaceForTodos } from './scanner';
import { TodoCodeLensProvider } from './codelens';

export function activate(context: vscode.ExtensionContext) {
    console.log('🚀 DevTodo is now active!');

    // --- FEATURE: Activate CodeLens ---
    const codeLensProvider = new TodoCodeLensProvider();
    // Register it for all programming languages!
    const codeLensDisposable = vscode.languages.registerCodeLensProvider({ scheme: 'file' }, codeLensProvider);
    context.subscriptions.push(codeLensDisposable);

    // --- COMMAND 7: Handle CodeLens Click (Safe Code Editing) ---
    let completeFromCodeLensCommand = vscode.commands.registerCommand('devtodo.completeFromCodeLens', async (uri: vscode.Uri, line: number) => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return;

        const document = editor.document;
        const lineText = document.lineAt(line).text;

        // Safely replace "TODO:" with "DONE:"
        const newText = lineText.replace(/TODO:/i, 'DONE:');

        // Create a safe WorkspaceEdit (this allows the user to press Ctrl+Z to undo it!)
        const edit = new vscode.WorkspaceEdit();
        const range = document.lineAt(line).range;
        edit.replace(uri, range, newText);

        // Apply the edit to the file
        await vscode.workspace.applyEdit(edit);
        
        // Refresh our UI and CodeLenses!
        codeLensProvider.refresh();
        todoProvider.refresh();
        
        vscode.window.showInformationMessage("Marked as DONE! 🎉");
    });

    // 1. Initialize the UI Provider
    const todoProvider = new TodoTreeProvider();
    vscode.window.registerTreeDataProvider('devtodo-sidebar', todoProvider);

    // 2. Initialize the Status Bar Widget
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'devtodo-sidebar.focus'; // Clicking it opens the sidebar
    context.subscriptions.push(statusBarItem);

    // Helper: Recounts tasks and updates the Status Bar
    async function updateStatusBar() {
        const tasks = await TaskStore.getTasks();
        const total = tasks.length;
        const completed = tasks.filter(t => t.completed).length;
        const pending = total - completed;

        if (total === 0) {
            statusBarItem.hide();
        } else {
            statusBarItem.text = `$(checklist) ${pending} Pending | $(pass-filled) ${completed} Done`;
            statusBarItem.show();
        }
    }

    // Call it once when the extension first loads
    updateStatusBar();

    // --- COMMAND 1: Add Normal Task ---
    let addTaskCommand = vscode.commands.registerCommand('devtodo.addTask', async () => {
        const taskText = await vscode.window.showInputBox({ prompt: "What do you need to do?" });
        if (taskText) {
            await TaskStore.addTask(taskText);
            todoProvider.refresh(); 
            updateStatusBar();
        }
    });

    // --- COMMAND 2: Create Task From Code (Master Level Multi-Line) ---
    let addFromCodeCommand = vscode.commands.registerCommand('devtodo.addTaskFromSelection', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showErrorMessage("Please open a file to use this feature.");
            return;
        }

        const fileUri = editor.document.uri.toString();
        const startLine = editor.selection.start.line;

        // Grab up to 5 lines of the highlighted code to create a super-secure fingerprint!
        const endLine = Math.min(editor.selection.end.line, startLine + 4);
        const selectionRange = new vscode.Range(startLine, 0, endLine, editor.document.lineAt(endLine).text.length);
        const codeSignature = editor.document.getText(selectionRange).trim();

        const taskText = await vscode.window.showInputBox({ 
            prompt: "Name this code task:",
            placeHolder: "e.g., Refactor this logic"
        });

        if (taskText) {
            await TaskStore.addTask(taskText, fileUri, startLine, codeSignature);
            todoProvider.refresh();
            updateStatusBar();
            vscode.window.showInformationMessage("Task attached to code! ⚓");
        }
    });

    // --- COMMAND 3: Jump to Code (With Proximity Fallback) ---
    let jumpToCodeCommand = vscode.commands.registerCommand('devtodo.jumpToCode', async (item: TodoItem) => {
        if (!item.task.fileUri || item.task.line === undefined) return;
        
        const uri = vscode.Uri.parse(item.task.fileUri);
        const doc = await vscode.workspace.openTextDocument(uri);
        const editor = await vscode.window.showTextDocument(doc);
        
        let targetLine = item.task.line;
        const fullText = doc.getText();

        if (item.task.codeSignature) {
            // 1. Try to find the EXACT multi-line block anywhere in the file
            const exactMatchIndex = fullText.indexOf(item.task.codeSignature);
            
            if (exactMatchIndex !== -1) {
                // Found the exact block! Convert the character index back into a line number
                targetLine = doc.positionAt(exactMatchIndex).line;
            } else {
                // 2. Fallback: Proximity Search! 
                // If the exact block fails (e.g., they edited a word inside it), 
                // search outwards from the original line using just the FIRST line of the block.
                const firstLineSignature = item.task.codeSignature.split('\n')[0].trim();
                vscode.window.showInformationMessage("Code block changed! Finding closest match...");
                
                let offset = 0;
                let found = false;

                while (offset < doc.lineCount && !found) {
                    // Look down
                    let lineBelow = item.task.line + offset;
                    if (lineBelow < doc.lineCount && doc.lineAt(lineBelow).text.includes(firstLineSignature)) {
                        targetLine = lineBelow;
                        found = true;
                    }
                    // Look up
                    let lineAbove = item.task.line - offset;
                    if (!found && lineAbove >= 0 && doc.lineAt(lineAbove).text.includes(firstLineSignature)) {
                        targetLine = lineAbove;
                        found = true;
                    }
                    offset++;
                }
            }
        }
        
        // Jump to the calculated line and center it on the screen!
        const position = new vscode.Position(targetLine, 0);
        editor.selection = new vscode.Selection(position, position);
        editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
    });

    // --- COMMAND 4: Toggle Task (Check/Uncheck) ---
    let toggleTaskCommand = vscode.commands.registerCommand('devtodo.toggleTask', async (item: TodoItem) => {
        await TaskStore.toggleTask(item.task.id);
        todoProvider.refresh();
        updateStatusBar();
    });

    // --- COMMAND 5: Delete Task (Trash Can) ---
    let deleteTaskCommand = vscode.commands.registerCommand('devtodo.deleteTask', async (item: TodoItem) => {
        await TaskStore.deleteTask(item.task.id);
        todoProvider.refresh();
        updateStatusBar();
    });

    // --- COMMAND 6: The Auto-Scanner ---
    let scanCommand = vscode.commands.registerCommand('devtodo.scanWorkspace', async () => {
        // Show a loading bar at the bottom!
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "Scanning workspace for TODOs...",
            cancellable: false
        }, async (progress) => {
            
            // 1. Run the scanner
            const foundTasks = await scanWorkspaceForTodos();
            
            // 2. Save them to the database
            await TaskStore.syncScannedTasks(foundTasks);
            
            // 3. Update the UI
            todoProvider.refresh();
            updateStatusBar();

            vscode.window.showInformationMessage(`Scan complete! Found ${foundTasks.length} TODOs. 🕵️‍♂️`);
        });
    });

    // Register everything so VS Code can clean it up when closed
    context.subscriptions.push(addTaskCommand, addFromCodeCommand, jumpToCodeCommand, toggleTaskCommand, deleteTaskCommand);
}

export function deactivate() {}