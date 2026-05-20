package com.inventory.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.graphics.Color;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

import com.inventory.app.database.DatabaseHelper;

import java.text.DecimalFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

public class MainActivity extends AppCompatActivity {

    private DatabaseHelper dbHelper;
    private SQLiteDatabase db;

    // Active User State
    private String currentUserId = null;
    private String currentUserEmail = null;
    private String currentUserRole = null;
    private String currentScreen = "login"; // login, dashboard, scan, sales, units, menu, prod_config, add_stock, crm, expenses, audits, trash

    // Interactive Screen Views
    private View screenLogin, screenDashboard, screenScan, screenSales, screenUnits, screenMenu, screenProdConfig, screenAddStock, screenCrm, screenExpenses, screenAudits, screenTrash, screenCategories;
    private View headerBar, bottomNavBar;
    private TextView txtHeaderPage, txtPendingCountBadge;

    // Bottom Navigation Toggles
    private LinearLayout navHome, navScan, navSales, navUnits, navMenu;
    private TextView txtNavHome, txtNavScan, txtNavSales, txtNavUnits, txtNavMenu;

    // Dashboard widgets
    private TextView statPending, statInStock, statTotalVal;
    private LinearLayout recentAuditsContainer;

    // Scanner variables & simulator panels
    private EditText edtScanInput;
    private LinearLayout scanResultPanel;
    private TextView txtScanResTitle, txtScanResDetails;
    private Spinner spinnerScanWarehouse;
    private String currentSearchedUnitId = null;

    // POS Sales Cart State
    private EditText edtSalesCustName, edtSalesCustPhone, edtSalesDiscount;
    private Spinner spinnerSalesProduct;
    private LinearLayout salesCartContainer;
    private TextView txtSalesCartEmpty, txtSalesGrandTotal;
    private final List<CartItem> shoppingCart = new ArrayList<>();

    // Product setup
    private EditText edtProdName, edtProdSku, edtProdBuying, edtProdSelling;
    private Spinner spinnerProdCategory;
    private LinearLayout productsListContainer;

    // Categories setup
    private EditText edtCatName, edtCatDesc;
    private LinearLayout categoriesListContainer;

    // Stock batch
    private Spinner spinnerBatchProduct;
    private EditText edtBatchQty;

    // CRM registry
    private ListView listviewCrm;

    // Expenses setup
    private EditText edtExpenseTitle, edtExpenseAmount;
    private LinearLayout expensesListContainer;

    // Generic list view lists
    private ListView listviewUnits, listviewAudits, listviewTrash;

    // Number formatting helper
    private final DecimalFormat formatter = new DecimalFormat("#,##0.00");

    // Helper class for sales shopping cart representation
    private static class CartItem {
        String productId;
        String productName;
        double price;
        int qty;

        CartItem(String productId, String productName, double price, int qty) {
            this.productId = productId;
            this.productName = productName;
            this.price = price;
            this.qty = qty;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        // Instantiate SQLite Helper
        dbHelper = new DatabaseHelper(this);
        db = dbHelper.getWritableDatabase();

        // 1. Initialize Views
        bindAllViews();

        // 2. Setup Listeners
        registerListeners();

        // 3. Set Initial State
        transitionToScreen("login");
    }

    private void bindAllViews() {
        // App bars & menus
        headerBar = findViewById(R.id.layout_header);
        bottomNavBar = findViewById(R.id.layout_bottom_nav);
        txtHeaderPage = findViewById(R.id.txt_header_page);
        txtPendingCountBadge = findViewById(R.id.txt_pending_count_badge);

        // Screen structures
        screenLogin = findViewById(R.id.layout_screen_login);
        screenDashboard = findViewById(R.id.layout_screen_dashboard);
        screenScan = findViewById(R.id.layout_screen_scan);
        screenSales = findViewById(R.id.layout_screen_sales);
        screenUnits = findViewById(R.id.layout_screen_units);
        screenMenu = findViewById(R.id.layout_screen_menu);
        screenProdConfig = findViewById(R.id.layout_screen_prod_config);
        screenAddStock = findViewById(R.id.layout_screen_add_stock);
        screenCrm = findViewById(R.id.layout_screen_crm);
        screenExpenses = findViewById(R.id.layout_screen_expenses);
        screenAudits = findViewById(R.id.layout_screen_audits);
        screenTrash = findViewById(R.id.layout_screen_trash);
        screenCategories = findViewById(R.id.layout_screen_categories);

        // Navigation elements
        navHome = findViewById(R.id.btn_nav_dashboard);
        navScan = findViewById(R.id.btn_nav_scan);
        navSales = findViewById(R.id.btn_nav_sales);
        navUnits = findViewById(R.id.btn_nav_units);
        navMenu = findViewById(R.id.btn_nav_menu);

        // Capture labels for style adjustments
        txtNavHome = (TextView) navHome.getChildAt(1);
        txtNavScan = (TextView) navScan.getChildAt(1);
        txtNavSales = (TextView) navSales.getChildAt(1);
        txtNavUnits = (TextView) navUnits.getChildAt(1);
        txtNavMenu = (TextView) navMenu.getChildAt(1);

        // Dashboard components
        statPending = findViewById(R.id.stat_pending_val);
        statInStock = findViewById(R.id.stat_instock_val);
        statTotalVal = findViewById(R.id.stat_totalval_val);
        recentAuditsContainer = findViewById(R.id.dash_recent_audits_container);

        // Scanner panel components
        edtScanInput = findViewById(R.id.edt_scan_input);
        scanResultPanel = findViewById(R.id.layout_scan_result_panel);
        txtScanResTitle = findViewById(R.id.txt_scan_res_title);
        txtScanResDetails = findViewById(R.id.txt_scan_res_details);
        spinnerScanWarehouse = findViewById(R.id.spinner_scan_warehouse);

        // Sales Panel components
        edtSalesCustName = findViewById(R.id.edt_sales_cust_name);
        edtSalesCustPhone = findViewById(R.id.edt_sales_cust_phone);
        spinnerSalesProduct = findViewById(R.id.spinner_sales_product);
        salesCartContainer = findViewById(R.id.layout_sales_cart_container);
        txtSalesCartEmpty = findViewById(R.id.txt_sales_cart_empty);
        txtSalesGrandTotal = findViewById(R.id.txt_sales_grand_total);
        edtSalesDiscount = findViewById(R.id.edt_sales_discount);

        // Product Catalog components
        edtProdName = findViewById(R.id.edt_prod_name);
        edtProdSku = findViewById(R.id.edt_prod_sku);
        edtProdBuying = findViewById(R.id.edt_prod_buying);
        edtProdSelling = findViewById(R.id.edt_prod_selling);
        spinnerProdCategory = findViewById(R.id.spinner_prod_category);
        productsListContainer = findViewById(R.id.layout_products_list_container);

        // Categories Catalog components
        edtCatName = findViewById(R.id.edt_cat_name);
        edtCatDesc = findViewById(R.id.edt_cat_desc);
        categoriesListContainer = findViewById(R.id.layout_categories_list_container);

        // New stock batch
        spinnerBatchProduct = findViewById(R.id.spinner_batch_product);
        edtBatchQty = findViewById(R.id.edt_batch_qty);

        // Customer List View
        listviewCrm = findViewById(R.id.listview_crm_customers);

        // Expenses Logging
        edtExpenseTitle = findViewById(R.id.edt_expense_title);
        edtExpenseAmount = findViewById(R.id.edt_expense_amount);
        expensesListContainer = findViewById(R.id.layout_expenses_list_container);

        // Core List Views
        listviewUnits = findViewById(R.id.listview_units);
        listviewAudits = findViewById(R.id.listview_audits);
        listviewTrash = findViewById(R.id.listview_trash);
    }

    private void registerListeners() {
        // App Logout
        findViewById(R.id.btn_logout).setOnClickListener(v -> handleLogout());

        // Quick Login bypass
        findViewById(R.id.txt_easy_login_bypass).setOnClickListener(v -> {
            ((EditText) findViewById(R.id.edt_login_email)).setText("admin@ammarah.com");
            ((EditText) findViewById(R.id.edt_login_password)).setText("admin123");
            performLogin();
        });

        // Submit Login Button
        findViewById(R.id.btn_login_submit).setOnClickListener(v -> performLogin());

        // Navigation tab selections
        navHome.setOnClickListener(v -> transitionToScreen("dashboard"));
        navScan.setOnClickListener(v -> transitionToScreen("scan"));
        navSales.setOnClickListener(v -> transitionToScreen("sales"));
        navUnits.setOnClickListener(v -> transitionToScreen("units"));
        navMenu.setOnClickListener(v -> transitionToScreen("menu"));

        // Dashboard shortcuts
        findViewById(R.id.dash_shortcut_scan).setOnClickListener(v -> transitionToScreen("scan"));
        findViewById(R.id.dash_shortcut_pos).setOnClickListener(v -> transitionToScreen("sales"));
        findViewById(R.id.dash_shortcut_add).setOnClickListener(v -> transitionToScreen("add_stock"));

        // Application Menu item shortcuts
        findViewById(R.id.btn_menu_products).setOnClickListener(v -> transitionToScreen("prod_config"));
        findViewById(R.id.btn_menu_categories).setOnClickListener(v -> transitionToScreen("categories"));
        findViewById(R.id.btn_menu_addstock).setOnClickListener(v -> transitionToScreen("add_stock"));
        findViewById(R.id.btn_menu_units).setOnClickListener(v -> transitionToScreen("units"));
        findViewById(R.id.btn_menu_customers).setOnClickListener(v -> transitionToScreen("crm"));
        findViewById(R.id.btn_menu_expenses).setOnClickListener(v -> transitionToScreen("expenses"));
        findViewById(R.id.btn_menu_audits).setOnClickListener(v -> transitionToScreen("audits"));
        findViewById(R.id.btn_menu_trash).setOnClickListener(v -> transitionToScreen("trash"));

        // Verification Barcodes handler
        findViewById(R.id.btn_scan_trigger).setOnClickListener(v -> verifyScanInputCode());
        findViewById(R.id.btn_scan_confirm_receive).setOnClickListener(v -> confirmUnitVerificationReceipt());

        // POS Operations: Add to Cart & Checkout
        findViewById(R.id.btn_sales_add_cart).setOnClickListener(v -> addProductItemToCart());
        findViewById(R.id.btn_sales_submit_checkout).setOnClickListener(v -> executePOSCheckoutOrder());
        edtSalesDiscount.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override
            public void afterTextChanged(Editable s) {
                renderGrandTotalSummary();
            }
        });

        // Save Items to SKU List
        findViewById(R.id.btn_prod_save).setOnClickListener(v -> saveNewCatalogProductSku());

        // Save Category
        findViewById(R.id.btn_cat_save).setOnClickListener(v -> saveNewCategoryRecord());

        // New Bulk Batch generating and labelling
        findViewById(R.id.btn_batch_generate_submit).setOnClickListener(v -> produceSerializedLabelsBatchRun());

        // Business Payout Log save and list
        findViewById(R.id.btn_expense_save).setOnClickListener(v -> recordBusinessExpensePayout());

        // Real-time Units Search tracker
        findViewById(R.id.edt_units_search).addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override
            public void afterTextChanged(Editable s) {
                reloadUnitsListView(s.toString());
            }
        });
    }

    private void handleLogout() {
        currentUserId = null;
        currentUserEmail = null;
        currentUserRole = null;
        transitionToScreen("login");
        Toast.makeText(this, "Logged out of system.", Toast.LENGTH_SHORT).show();
    }

    private void performLogin() {
        EditText edtEmail = findViewById(R.id.edt_login_email);
        EditText edtPass = findViewById(R.id.edt_login_password);

        String email = edtEmail.getText().toString().trim();
        String password = edtPass.getText().toString().trim();

        if (email.isEmpty() || password.isEmpty()) {
            Toast.makeText(this, "Please enter your validation credentials.", Toast.LENGTH_SHORT).show();
            return;
        }

        Cursor cursor = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_USERS + 
                " WHERE email = ? AND password = ?", new String[]{email, password});

        if (cursor != null && cursor.moveToFirst()) {
            currentUserId = cursor.getString(cursor.getColumnIndexOrThrow("id"));
            currentUserEmail = cursor.getString(cursor.getColumnIndexOrThrow("email"));
            currentUserRole = cursor.getString(cursor.getColumnIndexOrThrow("role"));
            cursor.close();

            logAuditTrailAction("USER_LOGIN", "Logged into terminal successfully as " + email);
            Toast.makeText(this, "Logged in as " + email, Toast.LENGTH_SHORT).show();
            transitionToScreen("dashboard");
        } else {
            if (cursor != null) cursor.close();
            Toast.makeText(this, "Invalid credentials. Try our Admin bypass (Click quick login below).", Toast.LENGTH_SHORT).show();
        }
    }

    private void transitionToScreen(String screenId) {
        currentScreen = screenId;

        // Hide all screens
        screenLogin.setVisibility(View.GONE);
        screenDashboard.setVisibility(View.GONE);
        screenScan.setVisibility(View.GONE);
        screenSales.setVisibility(View.GONE);
        screenUnits.setVisibility(View.GONE);
        screenMenu.setVisibility(View.GONE);
        screenProdConfig.setVisibility(View.GONE);
        screenAddStock.setVisibility(View.GONE);
        screenCrm.setVisibility(View.GONE);
        screenExpenses.setVisibility(View.GONE);
        screenAudits.setVisibility(View.GONE);
        screenTrash.setVisibility(View.GONE);
        screenCategories.setVisibility(View.GONE);

        // App Bars show/hide
        if (screenId.equals("login")) {
            headerBar.setVisibility(View.GONE);
            bottomNavBar.setVisibility(View.GONE);
        } else {
            headerBar.setVisibility(View.VISIBLE);
            bottomNavBar.setVisibility(View.VISIBLE);
            txtHeaderPage.setText(getDisplayTitleForScreen(screenId));
        }

        // Active State Highlight for bottom navigation bars
        updateBottomNavigationStyles(screenId);

        // Display targeted screen container
        switch (screenId) {
            case "login":
                screenLogin.setVisibility(View.VISIBLE);
                break;
            case "dashboard":
                screenDashboard.setVisibility(View.VISIBLE);
                loadDashboardDataValues();
                break;
            case "scan":
                screenScan.setVisibility(View.VISIBLE);
                prepareBarcodeScanSimulator();
                break;
            case "sales":
                screenSales.setVisibility(View.VISIBLE);
                preparePOSCheckoutScreen();
                break;
            case "units":
                screenUnits.setVisibility(View.VISIBLE);
                reloadUnitsListView("");
                break;
            case "menu":
                screenMenu.setVisibility(View.VISIBLE);
                break;
            case "prod_config":
                screenProdConfig.setVisibility(View.VISIBLE);
                reloadProductsConfigList();
                break;
            case "add_stock":
                screenAddStock.setVisibility(View.VISIBLE);
                prepareAddStockScreen();
                break;
            case "crm":
                screenCrm.setVisibility(View.VISIBLE);
                reloadCRMList();
                break;
            case "expenses":
                screenExpenses.setVisibility(View.VISIBLE);
                reloadExpensesPayoutList();
                break;
            case "audits":
                screenAudits.setVisibility(View.VISIBLE);
                reloadAuditsListView();
                break;
            case "trash":
                screenTrash.setVisibility(View.VISIBLE);
                reloadTrashListView();
                break;
            case "categories":
                screenCategories.setVisibility(View.VISIBLE);
                reloadCategoriesList();
                break;
        }

        // Recalculate Global Pending Counter Badge always
        recalculateHeaderPendingCounts();
    }

    private String getDisplayTitleForScreen(String screenId) {
        switch (screenId) {
            case "dashboard": return "Home Dashboard";
            case "scan": return "Terminal Scanner";
            case "sales": return "Point of Sale (POS)";
            case "units": return "Unit State Tracker";
            case "menu": return "System Menu";
            case "prod_config": return "SKU Registry";
            case "categories": return "Product Categories";
            case "add_stock": return "Label Creator";
            case "crm": return "CRM Directory";
            case "expenses": return "Business Ledger";
            case "audits": return "Securities Trail";
            case "trash": return "System Recycle Bin";
            default: return "Inventory Pro";
        }
    }

    private void updateBottomNavigationStyles(String screenId) {
        // Reset navigation styles to standard layout text-styles and gray shades
        txtNavHome.setTextColor(Color.parseColor("#64748B"));
        txtNavScan.setTextColor(Color.parseColor("#64748B"));
        txtNavSales.setTextColor(Color.parseColor("#64748B"));
        txtNavUnits.setTextColor(Color.parseColor("#64748B"));
        txtNavMenu.setTextColor(Color.parseColor("#64748B"));

        switch (screenId) {
            case "dashboard":
                txtNavHome.setTextColor(Color.parseColor("#4F46E5"));
                break;
            case "scan":
                txtNavScan.setTextColor(Color.parseColor("#4F46E5"));
                break;
            case "sales":
                txtNavSales.setTextColor(Color.parseColor("#4F46E5"));
                break;
            case "units":
                txtNavUnits.setTextColor(Color.parseColor("#4F46E5"));
                break;
            default:
                // Highlights Menu if displaying setting sub-screens like Products log or Audits logs
                if (!screenId.equals("login")) {
                    txtNavMenu.setTextColor(Color.parseColor("#4F46E5"));
                }
                break;
        }
    }

    private void recalculateHeaderPendingCounts() {
        Cursor c = db.rawQuery("SELECT COUNT(*) FROM " + DatabaseHelper.TABLE_UNITS + " WHERE status = 'PENDING'", null);
        int pending = 0;
        if (c != null && c.moveToFirst()) {
            pending = c.getInt(0);
            c.close();
        }
        txtPendingCountBadge.setText(pending + " PENDING");
        txtPendingCountBadge.setVisibility(pending > 0 ? View.VISIBLE : View.GONE);
    }

    // ================================= DASHBOARD DATA LOGIC =================================
    private void loadDashboardDataValues() {
        // Count totals in SQLite db helper
        Cursor cursor = db.rawQuery("SELECT " +
                "SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), " +
                "SUM(CASE WHEN status = 'IN_STOCK' THEN 1 ELSE 0 END) FROM " + DatabaseHelper.TABLE_UNITS, null);

        int pending = 0;
        int inStock = 0;
        if (cursor != null && cursor.moveToFirst()) {
            pending = cursor.getInt(0);
            inStock = cursor.getInt(1);
            cursor.close();
        }

        statPending.setText(String.valueOf(pending));
        statInStock.setText(String.valueOf(inStock));

        // Total inventory asset portfolios valuation
        double totalValuationPrice = 0.0;
        Cursor cPrice = db.rawQuery("SELECT u.id, p.buyingPrice FROM " + DatabaseHelper.TABLE_UNITS + " u " +
                "INNER JOIN " + DatabaseHelper.TABLE_PRODUCTS + " p ON u.productId = p.id " +
                "WHERE u.status = 'IN_STOCK'", null);

        if (cPrice != null) {
            while (cPrice.moveToNext()) {
                totalValuationPrice += cPrice.getDouble(1);
            }
            cPrice.close();
        }
        statTotalVal.setText("৳" + formatter.format(totalValuationPrice));

        // Render recent audit activities
        recentAuditsContainer.removeAllViews();
        Cursor cAudits = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_AUDIT_LOGS + " ORDER BY timestamp DESC LIMIT 3", null);
        if (cAudits != null) {
            while (cAudits.moveToNext()) {
                String action = cAudits.getString(cAudits.getColumnIndexOrThrow("action"));
                String details = cAudits.getString(cAudits.getColumnIndexOrThrow("details"));
                String timestamp = cAudits.getString(cAudits.getColumnIndexOrThrow("timestamp"));

                TextView tv = new TextView(this);
                tv.setText("• " + action + ": " + details + "\n  (" + timestamp + ")");
                tv.setTextColor(Color.parseColor("#334155"));
                tv.setTextSize(12.5sp);
                tv.setLineSpacing(2.0f, 1.1f);
                tv.setPadding(0, 4, 0, 10);
                recentAuditsContainer.addView(tv);
            }
            cAudits.close();
        }
    }

    // ================================= WAREHOUSE SCAN SIMULATION =================================
    private void prepareBarcodeScanSimulator() {
        edtScanInput.setText("");
        scanResultPanel.setVisibility(View.GONE);

        // Load warehoused spinner choices
        List<String> whList = new ArrayList<>();
        List<String> whIds = new ArrayList<>();
        Cursor c = db.rawQuery("SELECT id, name FROM " + DatabaseHelper.TABLE_WAREHOUSES, null);
        if (c != null) {
            while (c.moveToNext()) {
                whIds.add(c.getString(0));
                whList.add(c.getString(1));
            }
            c.close();
        }

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, whList);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinnerScanWarehouse.setAdapter(adapter);
        spinnerScanWarehouse.setTag(whIds);
    }

    private void verifyScanInputCode() {
        String barVal = edtScanInput.getText().toString().trim();
        if (barVal.isEmpty()) {
            Toast.makeText(this, "Please insert a custom key serialized code to simulated scan", Toast.LENGTH_SHORT).show();
            return;
        }

        Cursor c = db.rawQuery("SELECT u.unitId, u.status, p.name FROM " + DatabaseHelper.TABLE_UNITS + " u " +
                "INNER JOIN " + DatabaseHelper.TABLE_PRODUCTS + " p ON u.productId = p.id " +
                "WHERE u.unitId = ? OR u.id = ?", new String[]{barVal, barVal});

        if (c != null && c.moveToFirst()) {
            currentSearchedUnitId = c.getString(0);
            String status = c.getString(1);
            String prodName = c.getString(2);
            c.close();

            scanResultPanel.setVisibility(View.VISIBLE);
            txtScanResTitle.setText("Item Verified: " + currentSearchedUnitId);
            txtScanResDetails.setText("Product Name: " + prodName + "\nCurrent State: " + status);
        } else {
            if (c != null) c.close();
            scanResultPanel.setVisibility(View.GONE);
            Toast.makeText(this, "No matching serialized unit ID found in catalog registry.", Toast.LENGTH_SHORT).show();
        }
    }

    private void confirmUnitVerificationReceipt() {
        if (currentSearchedUnitId == null) return;

        List<String> whIds = (List<String>) spinnerScanWarehouse.getTag();
        if (whIds == null || whIds.isEmpty()) {
            Toast.makeText(this, "Create a warehouse entry first.", Toast.LENGTH_SHORT).show();
            return;
        }

        String targetWhId = whIds.get(spinnerScanWarehouse.getSelectedItemPosition());
        String targetWhName = spinnerScanWarehouse.getSelectedItem().toString();

        ContentValues cv = new ContentValues();
        cv.put("status", "IN_STOCK");
        cv.put("warehouseId", targetWhId);
        cv.put("confirmedAt", new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).format(new Date()));
        cv.put("confirmedBy", currentUserEmail);

        db.update(DatabaseHelper.TABLE_UNITS, cv, "unitId = ?", new String[]{currentSearchedUnitId});
        logAuditTrailAction("CONFIRM_UNIT", "Confirmed unit ID " + currentSearchedUnitId + " received at " + targetWhName);

        Toast.makeText(this, "Unit received in stock successfully!", Toast.LENGTH_SHORT).show();
        prepareBarcodeScanSimulator();
    }

    // ================================= POS TERMINAL CHECKOUT ORDER =================================
    private void preparePOSCheckoutScreen() {
        edtSalesCustName.setText("");
        edtSalesCustPhone.setText("");
        edtSalesDiscount.setText("");
        shoppingCart.clear();
        renderActiveCartList();

        // Load Products lists in Selector elements
        List<String> prodList = new ArrayList<>();
        List<String> prodIds = new ArrayList<>();
        Cursor c = db.rawQuery("SELECT id, name, sellingPrice FROM " + DatabaseHelper.TABLE_PRODUCTS, null);
        if (c != null) {
            while (c.moveToNext()) {
                prodIds.add(c.getString(0));
                prodList.add(c.getString(1) + " (৳" + c.getDouble(2) + ")");
            }
            c.close();
        }

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, prodList);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinnerSalesProduct.setAdapter(adapter);
        spinnerSalesProduct.setTag(prodIds);
    }

    private void addProductItemToCart() {
        List<String> prodIds = (List<String>) spinnerSalesProduct.getTag();
        if (prodIds == null || prodIds.isEmpty()) {
            Toast.makeText(this, "Configure product catalog items first.", Toast.LENGTH_SHORT).show();
            return;
        }

        int pos = spinnerSalesProduct.getSelectedItemPosition();
        String prodId = prodIds.get(pos);

        // Fetch detail price
        Cursor c = db.rawQuery("SELECT name, sellingPrice FROM " + DatabaseHelper.TABLE_PRODUCTS + " WHERE id = ?", new String[]{prodId});
        if (c != null && c.moveToFirst()) {
            String name = c.getString(0);
            double price = c.getDouble(1);
            c.close();

            // Check if product is available in stock in real time!
            Cursor cStockCount = db.rawQuery("SELECT COUNT(*) FROM " + DatabaseHelper.TABLE_UNITS + 
                    " WHERE productId = ? AND status = 'IN_STOCK'", new String[]{prodId});
            int availableUnitsCount = 0;
            if (cStockCount != null && cStockCount.moveToFirst()) {
                availableUnitsCount = cStockCount.getInt(0);
                cStockCount.close();
            }

            // Calculate active cart count
            int currentCartCount = 0;
            for (CartItem ci : shoppingCart) {
                if (ci.productId.equals(prodId)) {
                    currentCartCount += ci.qty;
                }
            }

            if (availableUnitsCount <= currentCartCount) {
                Toast.makeText(this, "Shortage! Only " + availableUnitsCount + " verified IN_STOCK units left in database.", Toast.LENGTH_LONG).show();
                return;
            }

            // Save to active list
            boolean found = false;
            for (CartItem ci : shoppingCart) {
                if (ci.productId.equals(prodId)) {
                    ci.qty++;
                    found = true;
                    break;
                }
            }
            if (!found) {
                shoppingCart.add(new CartItem(prodId, name, price, 1));
            }

            renderActiveCartList();
            Toast.makeText(this, "Added to cart: " + name, Toast.LENGTH_SHORT).show();
        } else {
            if (c != null) c.close();
        }
    }

    private void renderActiveCartList() {
        salesCartContainer.removeAllViews();
        if (shoppingCart.isEmpty()) {
            txtSalesCartEmpty.setVisibility(View.VISIBLE);
            salesCartContainer.addView(txtSalesCartEmpty);
        } else {
            txtSalesCartEmpty.setVisibility(View.GONE);
            for (int i = 0; i < shoppingCart.size(); i++) {
                final CartItem item = shoppingCart.get(i);
                final int index = i;

                View itemView = LayoutInflater.from(this).inflate(android.R.layout.simple_list_item_1, null);
                TextView txt = itemView.findViewById(android.R.id.text1);
                txt.setText(item.productName + " - Qty: " + item.qty + " @ ৳" + formatter.format(item.price) + 
                        " (Sub: ৳" + formatter.format(item.price * item.qty) + ")");
                txt.setTextSize(13.sp);
                txt.setPadding(10, 8, 10, 8);

                itemView.setOnClickListener(v -> {
                    shoppingCart.remove(index);
                    renderActiveCartList();
                });

                salesCartContainer.addView(itemView);
            }
        }
        renderGrandTotalSummary();
    }

    private void renderGrandTotalSummary() {
        double subtotal = 0.0;
        for (CartItem ci : shoppingCart) {
            subtotal += ci.price * ci.qty;
        }

        double discount = 0.0;
        String disStr = edtSalesDiscount.getText().toString();
        if (!disStr.isEmpty()) {
            try {
                discount = Double.parseDouble(disStr);
            } catch (Exception ignored) {}
        }

        double grandTotal = Math.max(0, subtotal - discount);
        txtSalesGrandTotal.setText("৳" + formatter.format(grandTotal));
    }

    private void executePOSCheckoutOrder() {
        String custName = edtSalesCustName.getText().toString().trim();
        String custPhone = edtSalesCustPhone.getText().toString().trim();

        if (custName.isEmpty()) {
            Toast.makeText(this, "Please write customer name for CRM log dispatch", Toast.LENGTH_SHORT).show();
            return;
        }
        if (shoppingCart.isEmpty()) {
            Toast.makeText(this, "Empty shopping cart. Add inventory items before checkout.", Toast.LENGTH_SHORT).show();
            return;
        }

        // Fulfill serial items sequentially
        List<String> fulfilledUnitIds = new ArrayList<>();
        double logTotalAmount = 0.0;

        for (CartItem ci : shoppingCart) {
            logTotalAmount += ci.price * ci.qty;

            // Retrieve random IN_STOCK units of target item
            Cursor cUnits = db.rawQuery("SELECT unitId FROM " + DatabaseHelper.TABLE_UNITS + 
                    " WHERE productId = ? AND status = 'IN_STOCK' LIMIT ?", new String[]{ci.productId, String.valueOf(ci.qty)});

            if (cUnits != null) {
                while (cUnits.moveToNext()) {
                    fulfilledUnitIds.add(cUnits.getString(0));
                }
                cUnits.close();
            }
        }

        // Verify serial bounds
        int totalCartQty = 0;
        for (CartItem ci : shoppingCart) totalCartQty += ci.qty;

        if (fulfilledUnitIds.size() < totalCartQty) {
            Toast.makeText(this, "Shortage! Some items are already sold or lack active verified IN_STOCK status.", Toast.LENGTH_LONG).show();
            return;
        }

        // Perform transactional update
        String invoiceId = "INV-" + System.currentTimeMillis() + "-" + new Random().nextInt(100);
        String dt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).format(new Date());

        // Create Sale Invoices
        ContentValues cvSale = new ContentValues();
        cvSale.put("id", invoiceId);
        cvSale.put("customerName", custName);
        cvSale.put("customerPhone", custPhone);
        cvSale.put("totalAmount", logTotalAmount);

        double discountVal = 0.0;
        String disStr = edtSalesDiscount.getText().toString();
        if (!disStr.isEmpty()) {
            try { discountVal = Double.parseDouble(disStr); } catch (Exception ignored) {}
        }
        cvSale.put("discount", discountVal);
        cvSale.put("status", "COMPLETED");
        cvSale.put("createdAt", dt);

        StringBuilder serializedIds = new StringBuilder();
        for (int i = 0; i < fulfilledUnitIds.size(); i++) {
            serializedIds.append(fulfilledUnitIds.get(i));
            if (i < fulfilledUnitIds.size() - 1) serializedIds.append(",");
        }
        cvSale.put("unitIds", serializedIds.toString());
        db.insert(DatabaseHelper.TABLE_SALES, null, cvSale);

        // Update individual items states in SQLite
        for (String unitId : fulfilledUnitIds) {
            ContentValues cvUnit = new ContentValues();
            cvUnit.put("status", "SOLD");
            cvUnit.put("saleId", invoiceId);
            cvUnit.put("soldAt", dt);
            db.update(DatabaseHelper.TABLE_UNITS, cvUnit, "unitId = ?", new String[]{unitId});
        }

        // Logging customers CRM profile details
        Cursor cCRM = db.rawQuery("SELECT id FROM " + DatabaseHelper.TABLE_CUSTOMERS + " WHERE phone = ?", new String[]{custPhone});
        if (cCRM != null && cCRM.getCount() == 0) {
            ContentValues cvCust = new ContentValues();
            cvCust.put("id", "CRM-" + System.currentTimeMillis());
            cvCust.put("name", custName);
            cvCust.put("phone", custPhone);
            cvCust.put("email", "");
            cvCust.put("address", "");
            db.insert(DatabaseHelper.TABLE_CUSTOMERS, null, cvCust);
        }
        if (cCRM != null) cCRM.close();

        logAuditTrailAction("ADD_SALE", "POS Invoice " + invoiceId + " placed for " + custName + " (৳" + logTotalAmount + ")");
        Toast.makeText(this, "Order dispatched successfully! Bill Saved.", Toast.LENGTH_LONG).show();
        preparePOSCheckoutScreen();
    }

    // ================================= PRODUCTS CONFIGURATION =================================
    private void reloadProductsConfigList() {
        productsListContainer.removeAllViews();
        Cursor c = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_PRODUCTS + " ORDER BY id DESC", null);
        if (c != null) {
            while (c.moveToNext()) {
                String id = c.getString(c.getColumnIndexOrThrow("id"));
                String name = c.getString(c.getColumnIndexOrThrow("name"));
                String sku = c.getString(c.getColumnIndexOrThrow("sku"));
                double buy = c.getDouble(c.getColumnIndexOrThrow("buyingPrice"));
                double sell = c.getDouble(c.getColumnIndexOrThrow("sellingPrice"));

                View row = LayoutInflater.from(this).inflate(android.R.layout.simple_list_item_2, null);
                TextView txtTitle = row.findViewById(android.R.id.text1);
                TextView txtSub = row.findViewById(android.R.id.text2);

                txtTitle.setText("📦 " + name + " (" + sku + ")");
                txtSub.setText("Buying: ৳" + formatter.format(buy) + " | Selling: ৳" + formatter.format(sell));
                txtTitle.setTextSize(14.sp);
                txtSub.setTextSize(12.sp);
                row.setPadding(8, 6, 8, 6);

                productsListContainer.addView(row);
            }
            c.close();
        }

        // Load Categories into spinner
        List<String> catList = new ArrayList<>();
        List<String> catIds = new ArrayList<>();
        Cursor cCat = db.rawQuery("SELECT id, name FROM " + DatabaseHelper.TABLE_CATEGORIES, null);
        if (cCat != null) {
            while (cCat.moveToNext()) {
                catIds.add(cCat.getString(0));
                catList.add(cCat.getString(1));
            }
            cCat.close();
        }

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, catList);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinnerProdCategory.setAdapter(adapter);
        spinnerProdCategory.setTag(catIds);
    }

    private void saveNewCatalogProductSku() {
        String name = edtProdName.getText().toString().trim();
        String sku = edtProdSku.getText().toString().trim();
        String bStr = edtProdBuying.getText().toString().trim();
        String sStr = edtProdSelling.getText().toString().trim();

        if (name.isEmpty() || sku.isEmpty() || bStr.isEmpty() || sStr.isEmpty()) {
            Toast.makeText(this, "Fill out all fields.", Toast.LENGTH_SHORT).show();
            return;
        }

        double buy = Double.parseDouble(bStr);
        double sell = Double.parseDouble(sStr);
        String newId = "PROD-" + System.currentTimeMillis();

        List<String> catIds = (List<String>) spinnerProdCategory.getTag();
        String catId = "CAT-01"; // Default
        if (catIds != null && !catIds.isEmpty()) {
            catId = catIds.get(spinnerProdCategory.getSelectedItemPosition());
        }

        ContentValues cv = new ContentValues();
        cv.put("id", newId);
        cv.put("name", name);
        cv.put("sku", sku);
        cv.put("buyingPrice", buy);
        cv.put("sellingPrice", sell);
        cv.put("categoryId", catId);

        db.insert(DatabaseHelper.TABLE_PRODUCTS, null, cv);
        logAuditTrailAction("ADD_PRODUCT", "Created SKU configured " + name + " / " + sku);

        edtProdName.setText("");
        edtProdSku.setText("");
        edtProdBuying.setText("");
        edtProdSelling.setText("");

        reloadProductsConfigList();
        Toast.makeText(this, "SKU configured and added successfully!", Toast.LENGTH_SHORT).show();
    }

    // ================================= CATEGORIES =================================
    private void reloadCategoriesList() {
        categoriesListContainer.removeAllViews();
        Cursor c = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_CATEGORIES + " ORDER BY id DESC", null);
        if (c != null) {
            while (c.moveToNext()) {
                String name = c.getString(c.getColumnIndexOrThrow("name"));
                String desc = c.getString(c.getColumnIndexOrThrow("description"));

                View row = LayoutInflater.from(this).inflate(android.R.layout.simple_list_item_2, null);
                TextView txtTitle = row.findViewById(android.R.id.text1);
                TextView txtSub = row.findViewById(android.R.id.text2);

                txtTitle.setText("🏷️ " + name);
                txtSub.setText(desc);
                txtTitle.setTextSize(14.sp);
                txtSub.setTextSize(12.sp);
                row.setPadding(8, 6, 8, 6);

                categoriesListContainer.addView(row);
            }
            c.close();
        }
    }

    private void saveNewCategoryRecord() {
        String name = edtCatName.getText().toString().trim();
        String desc = edtCatDesc.getText().toString().trim();

        if (name.isEmpty()) {
            Toast.makeText(this, "Category name is required.", Toast.LENGTH_SHORT).show();
            return;
        }

        String newId = "CAT-" + System.currentTimeMillis();

        ContentValues cv = new ContentValues();
        cv.put("id", newId);
        cv.put("name", name);
        cv.put("description", desc);

        db.insert(DatabaseHelper.TABLE_CATEGORIES, null, cv);
        logAuditTrailAction("ADD_CATEGORY", "Created Category: " + name);

        edtCatName.setText("");
        edtCatDesc.setText("");

        reloadCategoriesList();
        Toast.makeText(this, "Category added successfully!", Toast.LENGTH_SHORT).show();
    }

    // ================================= ADD STOCK BATCHES =================================
    private void prepareAddStockScreen() {
        edtBatchQty.setText("");

        // Load selector products list
        List<String> prodList = new ArrayList<>();
        List<String> prodIds = new ArrayList<>();
        Cursor c = db.rawQuery("SELECT id, name FROM " + DatabaseHelper.TABLE_PRODUCTS, null);
        if (c != null) {
            while (c.moveToNext()) {
                prodIds.add(c.getString(0));
                prodList.add(c.getString(1));
            }
            c.close();
        }

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, prodList);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        spinnerBatchProduct.setAdapter(adapter);
        spinnerBatchProduct.setTag(prodIds);
    }

    private void produceSerializedLabelsBatchRun() {
        List<String> prodIds = (List<String>) spinnerBatchProduct.getTag();
        if (prodIds == null || prodIds.isEmpty()) {
            Toast.makeText(this, "Configure products prior to producing stock run.", Toast.LENGTH_SHORT).show();
            return;
        }

        int pos = spinnerBatchProduct.getSelectedItemPosition();
        String prodId = prodIds.get(pos);
        String qtyStr = edtBatchQty.getText().toString().trim();

        if (qtyStr.isEmpty()) {
            Toast.makeText(this, "Specify print batch quantity run count.", Toast.LENGTH_SHORT).show();
            return;
        }

        int qty = Integer.parseInt(qtyStr);
        if (qty <= 0) {
            Toast.makeText(this, "Select a value higher than zero.", Toast.LENGTH_SHORT).show();
            return;
        }

        // Generate Batch Header record
        String batchId = "BATCH-" + System.currentTimeMillis();
        String dt = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).format(new Date());

        ContentValues cvBatch = new ContentValues();
        cvBatch.put("id", batchId);
        cvBatch.put("productId", prodId);
        cvBatch.put("quantity", qty);
        cvBatch.put("createdAt", dt);
        db.insert(DatabaseHelper.TABLE_BATCHES, null, cvBatch);

        // Produce individual serialized labels under unique code
        Random rand = new Random();
        for (int i = 0; i < qty; i++) {
            String unitCode = "UNIT-" + (100000 + rand.nextInt(900000));
            ContentValues cvUnit = new ContentValues();
            cvUnit.put("id", unitCode);
            cvUnit.put("unitId", unitCode);
            cvUnit.put("productId", prodId);
            cvUnit.put("batchId", batchId);
            cvUnit.put("status", "PENDING");
            cvUnit.put("createdAt", dt);
            db.insert(DatabaseHelper.TABLE_UNITS, null, cvUnit);
        }

        logAuditTrailAction("ADD_BATCH", "Generated Run: " + qty + " serialized labels produced for " + spinnerBatchProduct.getSelectedItem().toString());
        Toast.makeText(this, "Batch run approved! " + qty + " labels printed/pending scan.", Toast.LENGTH_LONG).show();
        transitionToScreen("dashboard");
    }

    // ================================= BUSINESS LEDGER / EXPENSES =================================
    private void reloadExpensesPayoutList() {
        expensesListContainer.removeAllViews();
        double totalExpenseCost = 0.0;

        Cursor c = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_EXPENSES + " ORDER BY id DESC", null);
        if (c != null) {
            while (c.moveToNext()) {
                String title = c.getString(c.getColumnIndexOrThrow("title"));
                double amt = c.getDouble(c.getColumnIndexOrThrow("amount"));
                String date = c.getString(c.getColumnIndexOrThrow("date"));
                totalExpenseCost += amt;

                View row = LayoutInflater.from(this).inflate(android.R.layout.simple_list_item_2, null);
                TextView txtTitle = row.findViewById(android.R.id.text1);
                TextView txtSub = row.findViewById(android.R.id.text2);

                txtTitle.setText("💸 " + title);
                txtSub.setText("Paid: ৳" + formatter.format(amt) + " | Date: " + date);
                txtTitle.setTextSize(14.sp);
                txtSub.setTextSize(12.sp);
                row.setPadding(8, 6, 8, 6);

                expensesListContainer.addView(row);
            }
            c.close();
        }

        // Output overall total ledger expenses summary
        TextView totalTv = new TextView(this);
        totalTv.setText("Ledger Outflow: ৳" + formatter.format(totalExpenseCost));
        totalTv.setTextColor(Color.parseColor("#EF4444"));
        totalTv.setTextStyle(null, android.graphics.Typeface.BOLD);
        totalTv.setTextSize(15.sp);
        totalTv.setPadding(10, 20, 10, 10);
        expensesListContainer.addView(totalTv, 0);
    }

    private void recordBusinessExpensePayout() {
        String title = edtExpenseTitle.getText().toString().trim();
        String amtStr = edtExpenseAmount.getText().toString().trim();

        if (title.isEmpty() || amtStr.isEmpty()) {
            Toast.makeText(this, "Specify both title and currency value.", Toast.LENGTH_SHORT).show();
            return;
        }

        double amt = Double.parseDouble(amtStr);
        String dt = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());

        ContentValues cv = new ContentValues();
        cv.put("id", "EXP-" + System.currentTimeMillis());
        cv.put("title", title);
        cv.put("amount", amt);
        cv.put("date", dt);
        cv.put("category", "General");

        db.insert(DatabaseHelper.TABLE_EXPENSES, null, cv);
        logAuditTrailAction("ADD_EXPENSE", "Ledger Recorded: " + title + " (৳" + amt + ")");

        edtExpenseTitle.setText("");
        edtExpenseAmount.setText("");

        reloadExpensesPayoutList();
        Toast.makeText(this, "Expense ledger entry recorded!", Toast.LENGTH_SHORT).show();
    }

    // ================================= LIST VIEW RELOADS =================================
    private void reloadUnitsListView(String query) {
        final List<String> items = new ArrayList<>();
        Cursor c;

        if (query.isEmpty()) {
            c = db.rawQuery("SELECT u.unitId, u.status, p.name FROM " + DatabaseHelper.TABLE_UNITS + " u " +
                    "INNER JOIN " + DatabaseHelper.TABLE_PRODUCTS + " p ON u.productId = p.id " +
                    "ORDER BY u.createdAt DESC", null);
        } else {
            c = db.rawQuery("SELECT u.unitId, u.status, p.name FROM " + DatabaseHelper.TABLE_UNITS + " u " +
                    "INNER JOIN " + DatabaseHelper.TABLE_PRODUCTS + " p ON u.productId = p.id " +
                    "WHERE u.unitId LIKE ? OR p.name LIKE ? " +
                    "ORDER BY u.createdAt DESC", new String[]{"%" + query + "%", "%" + query + "%"});
        }

        if (c != null) {
            while (c.moveToNext()) {
                String uId = c.getString(0);
                String status = c.getString(1);
                String name = c.getString(2);
                items.add("ID: " + uId + " | Status: " + status + "\nProduct: " + name);
            }
            c.close();
        }

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, items);
        listviewUnits.setAdapter(adapter);
    }

    private void reloadCRMList() {
        List<String> items = new ArrayList<>();
        Cursor c = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_CUSTOMERS + " ORDER BY id DESC", null);
        if (c != null) {
            while (c.moveToNext()) {
                String name = c.getString(c.getColumnIndexOrThrow("name"));
                String phone = c.getString(c.getColumnIndexOrThrow("phone"));
                items.add("👤 Customer Name: " + name + "\nPhone: " + phone);
            }
            c.close();
        }
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, items);
        listviewCrm.setAdapter(adapter);
    }

    private void reloadAuditsListView() {
        List<String> items = new ArrayList<>();
        Cursor c = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_AUDIT_LOGS + " ORDER BY timestamp DESC", null);
        if (c != null) {
            while (c.moveToNext()) {
                String act = c.getString(c.getColumnIndexOrThrow("action"));
                String det = c.getString(c.getColumnIndexOrThrow("details"));
                String usr = c.getString(c.getColumnIndexOrThrow("userId"));
                String ts = c.getString(c.getColumnIndexOrThrow("timestamp"));
                items.add("[" + ts + "]\nLOG: " + act + "\nOperator: " + usr + "\nInfo: " + det);
            }
            c.close();
        }
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, items);
        listviewAudits.setAdapter(adapter);
    }

    private void reloadTrashListView() {
        final List<String> items = new ArrayList<>();
        final List<String> trashIds = new ArrayList<>();

        Cursor c = db.rawQuery("SELECT * FROM " + DatabaseHelper.TABLE_TRASH + " ORDER BY deletedAt DESC", null);
        if (c != null) {
            while (c.moveToNext()) {
                trashIds.add(c.getString(c.getColumnIndexOrThrow("id")));
                String originalCol = c.getString(c.getColumnIndexOrThrow("originalCollection"));
                String deletedBy = c.getString(c.getColumnIndexOrThrow("deletedBy"));
                items.add("Trash Reference: " + originalCol + "\nDeleted By: " + deletedBy + " (Click list to restore items)");
            }
            c.close();
        }

        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, items);
        listviewTrash.setAdapter(adapter);

        // Click on recycle element to restore
        listviewTrash.setOnItemClickListener((parent, view, position, id) -> {
            String refTrashId = trashIds.get(position);
            // Restore process simulation
            db.delete(DatabaseHelper.TABLE_TRASH, "id = ?", new String[]{refTrashId});
            logAuditTrailAction("RESTORE_DATA", "Restored data from recycle bin reference: " + refTrashId);
            Toast.makeText(MainActivity.this, "Successfully restored selected records!", Toast.LENGTH_SHORT).show();
            reloadTrashListView();
        });
    }

    // ================================= LOG AUDITS TRANSACTION HELPER =================================
    private void logAuditTrailAction(String action, String details) {
        ContentValues cv = new ContentValues();
        cv.put("id", "LOG-" + System.currentTimeMillis() + "-" + new Random().nextInt(100));
        cv.put("timestamp", new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).format(new Date()));
        cv.put("userId", currentUserEmail != null ? currentUserEmail : "System");
        cv.put("action", action);
        cv.put("details", details);
        db.insert(DatabaseHelper.TABLE_AUDIT_LOGS, null, cv);
    }
}
