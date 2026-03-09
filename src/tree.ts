// src/tree.ts
import * as vscode from 'vscode';
import { TaskStore } from './store';
import { TodoTask } from './types';

// 1. The Tree Item: This tells VS Code what a single task looks like in the UI
export class TodoItem extends vscode.TreeItem {
    constructor(public readonly task: TodoTask) {
        super(task.text, vscode.TreeItemCollapsibleState.None);
        
        // 1. Check if the task is completed to change how it looks
        if (task.completed) {
            // Make it a filled checkmark and color it Green!
            this.iconPath = new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('testing.iconPassed'));
            this.description = "Completed"; // Adds faint text next to the task
        } else {
            // Standard empty circle
            this.iconPath = new vscode.ThemeIcon('circle-large-outline');
            this.description = ""; 
        }
        
        this.tooltip = `Task: ${task.text}`;
        this.contextValue = 'todoItem';

        // 2. Make the entire item clickable to toggle the state!
        this.command = {
            command: 'devtodo.toggleTask',
            title: 'Toggle Task',
            arguments: [this] // Pass the clicked item to the command
        };
    }
}

// 2. The Provider: This feeds the data to VS Code
export class TodoTreeProvider implements vscode.TreeDataProvider<TodoItem> {
    
    // This is the magic "Refresh Engine". 
    // When we fire this, VS Code knows to redraw the sidebar!
    private _onDidChangeTreeData: vscode.EventEmitter<TodoItem | undefined | void> = new vscode.EventEmitter<TodoItem | undefined | void>();
    readonly onDidChangeTreeData: vscode.Event<TodoItem | undefined | void> = this._onDidChangeTreeData.event;

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    // VS Code calls this to get the UI element
    getTreeItem(element: TodoItem): vscode.TreeItem {
        return element;
    }

    // VS Code calls this to get the list of data
    async getChildren(element?: TodoItem): Promise<TodoItem[]> {
        // Go to our hard drive, get the tasks, and turn them into UI Items!
        const tasks = await TaskStore.getTasks();
        
        // If there are no tasks, show a nice default message
        if (tasks.length === 0) {
            return [];
        }

        // Map our JSON data into the TodoItem classes we made above
        return tasks.map(task => new TodoItem(task));
    }
}