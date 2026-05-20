package com.inventory.app.database;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.util.Log;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class DatabaseHelper extends SQLiteOpenHelper {
    private static final String DATABASE_NAME = "ammarah_inventory_pro.db";
    private static final int DATABASE_VERSION = 1;

    // Table names
    public static final String TABLE_USERS = "users";
    public static final String TABLE_CATEGORIES = "categories";
    public static final String TABLE_WAREHOUSES = "warehouses";
    public static final String TABLE_SUPPLIERS = "suppliers";
    public static final String TABLE_PRODUCTS = "products";
    public static final String TABLE_BATCHES = "batches";
    public static final String TABLE_UNITS = "units";
    public static final String TABLE_SALES = "sales";
    public static final String TABLE_EXPENSES = "expenses";
    public static final String TABLE_CUSTOMERS = "customers";
    public static final String TABLE_AUDIT_LOGS = "audit_logs";
    public static final String TABLE_TRASH = "trash";

    public DatabaseHelper(Context context) {
        super(context, DATABASE_NAME, null, DATABASE_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        // Users
        db.execSQL("CREATE TABLE " + TABLE_USERS + " (" +
                "id TEXT PRIMARY KEY, " +
                "name TEXT, " +
                "email TEXT UNIQUE, " +
                "password TEXT, " +
                "role TEXT)");

        // Categories
        db.execSQL("CREATE TABLE " + TABLE_CATEGORIES + " (" +
                "id TEXT PRIMARY KEY, " +
                "name TEXT, " +
                "description TEXT)");

        // Warehouses
        db.execSQL("CREATE TABLE " + TABLE_WAREHOUSES + " (" +
                "id TEXT PRIMARY KEY, " +
                "name TEXT, " +
                "location TEXT, " +
                "capacity INTEGER)");

        // Suppliers
        db.execSQL("CREATE TABLE " + TABLE_SUPPLIERS + " (" +
                "id TEXT PRIMARY KEY, " +
                "name TEXT, " +
                "contact TEXT, " +
                "email TEXT)");

        // Products
        db.execSQL("CREATE TABLE " + TABLE_PRODUCTS + " (" +
                "id TEXT PRIMARY KEY, " +
                "name TEXT, " +
                "sku TEXT, " +
                "categoryId TEXT, " +
                "buyingPrice REAL, " +
                "sellingPrice REAL, " +
                "supplierId TEXT)");

        // Batches
        db.execSQL("CREATE TABLE " + TABLE_BATCHES + " (" +
                "id TEXT PRIMARY KEY, " +
                "productId TEXT, " +
                "supplierId TEXT, " +
                "warehouseId TEXT, " +
                "quantity INTEGER, " +
                "createdAt TEXT)");

        // Units (Serialized inventory items)
        db.execSQL("CREATE TABLE " + TABLE_UNITS + " (" +
                "id TEXT PRIMARY KEY, " +
                "unitId TEXT, " +
                "productId TEXT, " +
                "batchId TEXT, " +
                "warehouseId TEXT, " +
                "status TEXT, " + // PENDING, IN_STOCK, SOLD
                "createdAt TEXT, " +
                "confirmedAt TEXT, " +
                "confirmedBy TEXT, " +
                "soldAt TEXT, " +
                "saleId TEXT)");

        // Sales (Invoices)
        db.execSQL("CREATE TABLE " + TABLE_SALES + " (" +
                "id TEXT PRIMARY KEY, " +
                "customerName TEXT, " +
                "customerPhone TEXT, " +
                "totalAmount REAL, " +
                "discount REAL, " +
                "status TEXT, " + // COMPLETED, PENDING, CANCELLED
                "createdAt TEXT, " +
                "unitIds TEXT)"); // Comma separated list of unit IDs

        // Expenses
        db.execSQL("CREATE TABLE " + TABLE_EXPENSES + " (" +
                "id TEXT PRIMARY KEY, " +
                "title TEXT, " +
                "category TEXT, " +
                "amount REAL, " +
                "date TEXT, " +
                "description TEXT)");

        // Customers
        db.execSQL("CREATE TABLE " + TABLE_CUSTOMERS + " (" +
                "id TEXT PRIMARY KEY, " +
                "name TEXT, " +
                "phone TEXT, " +
                "email TEXT, " +
                "address TEXT)");

        // Audit Logs
        db.execSQL("CREATE TABLE " + TABLE_AUDIT_LOGS + " (" +
                "id TEXT PRIMARY KEY, " +
                "timestamp TEXT, " +
                "userId TEXT, " +
                "action TEXT, " +
                "details TEXT)");

        // Recycle Bin Trash
        db.execSQL("CREATE TABLE " + TABLE_TRASH + " (" +
                "id TEXT PRIMARY KEY, " +
                "originalId TEXT, " +
                "originalCollection TEXT, " +
                "dataJson TEXT, " +
                "deletedAt TEXT, " +
                "deletedBy TEXT)");

        // Seed some starter data if needed
        seedStarterData(db);
    }

    private void seedStarterData(SQLiteDatabase db) {
        // Initial Admin User
        ContentValues cv = new ContentValues();
        cv.put("id", "USER-ADMIN");
        cv.put("name", "Super Admin");
        cv.put("email", "admin@ammarah.com");
        cv.put("password", "admin123");
        cv.put("role", "SUPER_ADMIN");
        db.insert(TABLE_USERS, null, cv);

        // Initial Warehouses
        cv.clear();
        cv.put("id", "WH-01");
        cv.put("name", "Main Dhaka Warehouse");
        cv.put("location", "Dhaka Central");
        cv.put("capacity", 5000);
        db.insert(TABLE_WAREHOUSES, null, cv);

        cv.clear();
        cv.put("id", "WH-02");
        cv.put("name", "Chittagong Depot");
        cv.put("location", "Port Road CTG");
        cv.put("capacity", 2000);
        db.insert(TABLE_WAREHOUSES, null, cv);

        // Initial Categories
        cv.clear();
        cv.put("id", "CAT-01");
        cv.put("name", "Consumer Electronics");
        cv.put("description", "Smartphones, Tablets, and Accessories");
        db.insert(TABLE_CATEGORIES, null, cv);

        cv.clear();
        cv.put("id", "CAT-02");
        cv.put("name", "Industrial Machinery");
        cv.put("description", "High-power motors, belts and heavy bearings");
        db.insert(TABLE_CATEGORIES, null, cv);

        // Initial Products
        cv.clear();
        cv.put("id", "PROD-01");
        cv.put("name", "Ammarah Industrial Motor S5");
        cv.put("sku", "AM-MOT-S5");
        cv.put("categoryId", "CAT-02");
        cv.put("buyingPrice", 12000.0);
        cv.put("sellingPrice", 16500.0);
        cv.put("supplierId", "SUP-01");
        db.insert(TABLE_PRODUCTS, null, cv);

        cv.clear();
        cv.put("id", "PROD-02");
        cv.put("name", "Smart Fusion Processor V2");
        cv.put("sku", "SF-PROC-V2");
        cv.put("categoryId", "CAT-01");
        cv.put("buyingPrice", 4500.0);
        cv.put("sellingPrice", 6800.0);
        cv.put("supplierId", "SUP-01");
        db.insert(TABLE_PRODUCTS, null, cv);

        // Initial Suppliers
        cv.clear();
        cv.put("id", "SUP-01");
        cv.put("name", "Global Core Suppliers Ltd");
        cv.put("contact", "+8801712345678");
        cv.put("email", "supply@globalcore.com");
        db.insert(TABLE_SUPPLIERS, null, cv);

        // Initial Audits
        cv.clear();
        cv.put("id", "LOG-1");
        cv.put("timestamp", "2026-05-20T10:00:00Z");
        cv.put("userId", "admin@ammarah.com");
        cv.put("action", "INITIALIZE_SYSTEM");
        cv.put("details", "System database created successfully with seed data.");
        db.insert(TABLE_AUDIT_LOGS, null, cv);
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_USERS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_CATEGORIES);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_WAREHOUSES);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_SUPPLIERS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_PRODUCTS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_BATCHES);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_UNITS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_SALES);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_EXPENSES);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_CUSTOMERS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_AUDIT_LOGS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_TRASH);
        onCreate(db);
    }
}
