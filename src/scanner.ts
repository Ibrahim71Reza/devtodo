import * as vscode from 'vscode';
import { TodoTask } from './types';

export async function scanWorkspaceForTodos(): Promise<TodoTask[]> {
    const foundTasks: TodoTask[] = [];

    const excludePattern = '**/{node_modules,.git,dist,build,out,coverage,.next,venv,env,.vscode}/**';
    const files = await vscode.workspace.findFiles('**/*', excludePattern, 5000);

    const todoRegex = /(?:\/\/|#)\s*TODO:\s*(.*)/i;

    for (const fileUri of files) {
        // Never scan a JSON database file!
        if (fileUri.path.endsWith('.json')) continue;

        try {
            const fileData = await vscode.workspace.fs.readFile(fileUri);
            const fileText = new TextDecoder().decode(fileData);
            
            const lines = fileText.split('\n');

            for (let i = 0; i < lines.length; i++) {
                const lineText = lines[i].trim();
                const match = lineText.match(todoRegex);

                if (match) {
                    const cleanText = match[1].trim(); 

                    foundTasks.push({
                        id: `auto-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                        text: cleanText || "TODO",
                        completed: false,
                        fileUri: fileUri.toString(),
                        line: i, 
                        codeSignature: lineText, 
                        isAutoScanned: true 
                    });

                    if (foundTasks.length >= 300) {
                        return foundTasks;
                    }
                }
            }
        } catch (error) {
            continue;
        }
    }

    return foundTasks;
}