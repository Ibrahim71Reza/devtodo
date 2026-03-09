// src/store.ts
import * as vscode from 'vscode';
import { TodoTask } from './types';

export class TaskStore {
    // 1. Find the .vscode/devtodo.json file in the current project
    private static getTodoUri(): vscode.Uri | undefined {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders) {
            return undefined; // No folder is opened in VS Code
        }
        // Creates a path to: [Current Folder]/.vscode/devtodo.json
        return vscode.Uri.joinPath(folders[0].uri, '.vscode', 'devtodo.json');
    }

    // 2. Read the tasks from the file
    static async getTasks(): Promise<TodoTask[]> {
        const uri = this.getTodoUri();
        if (!uri) return [];

        try {
            // Read the file and decode it from binary back to text
            const fileData = await vscode.workspace.fs.readFile(uri);
            const jsonString = new TextDecoder().decode(fileData);
            return JSON.parse(jsonString);
        } catch (error) {
            // If the file doesn't exist yet, just return an empty list
            return [];
        }
    }

    // 3. Add a new task (Now supports Code Signatures!)
    static async addTask(text: string, fileUri?: string, line?: number, codeSignature?: string): Promise<void> {
        const uri = this.getTodoUri();
        if (!uri) {
            vscode.window.showErrorMessage("Please open a project folder first!");
            return;
        }

        const tasks = await this.getTasks();
        const newTask: TodoTask = {
            id: Date.now().toString(),
            text: text,
            completed: false,
            fileUri: fileUri,
            line: line,
            codeSignature: codeSignature // Save the signature!
        };
        tasks.push(newTask);

        const jsonString = JSON.stringify(tasks, null, 2);
        const fileData = new TextEncoder().encode(jsonString);

        await vscode.workspace.fs.writeFile(uri, fileData);
    }

    // 4. Delete a task by its ID
    static async deleteTask(id: string): Promise<void> {
        const uri = this.getTodoUri();
        if (!uri) return;

        let tasks = await this.getTasks();
        
        // Filter out the task that matches the ID we want to delete
        tasks = tasks.filter(task => task.id !== id);

        // Save the updated list back to the file
        const jsonString = JSON.stringify(tasks, null, 2);
        const fileData = new TextEncoder().encode(jsonString);

        await vscode.workspace.fs.writeFile(uri, fileData);
    }

    // 6. Sync the Auto-Scanned Tasks
    static async syncScannedTasks(scannedTasks: TodoTask[]): Promise<void> {
        const uri = this.getTodoUri();
        if (!uri) return;

        let tasks = await this.getTasks();
        
        // Keep ONLY the manual tasks (delete the old auto-scanned ones)
        tasks = tasks.filter(task => !task.isAutoScanned);
        
        // Add the fresh newly scanned ones!
        tasks.push(...scannedTasks);

        const jsonString = JSON.stringify(tasks, null, 2);
        const fileData = new TextEncoder().encode(jsonString);
        await vscode.workspace.fs.writeFile(uri, fileData);
    }

    // 5. Toggle a task's completed state
    static async toggleTask(id: string): Promise<void> {
        const uri = this.getTodoUri();
        if (!uri) return;

        let tasks = await this.getTasks();
        
        // Find the task we clicked on
        const taskIndex = tasks.findIndex(task => task.id === id);
        
        if (taskIndex > -1) {
            // Flip the completed status (if true, make false. If false, make true)
            tasks[taskIndex].completed = !tasks[taskIndex].completed;

            // Save the updated list back to the file
            const jsonString = JSON.stringify(tasks, null, 2);
            const fileData = new TextEncoder().encode(jsonString);
            await vscode.workspace.fs.writeFile(uri, fileData);
        }
    }

}