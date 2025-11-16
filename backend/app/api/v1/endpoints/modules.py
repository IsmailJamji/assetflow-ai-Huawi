from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File as FastAPIFile, Query
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from app.core.database import get_db
from app.core.middleware import get_current_user
from app.core.permissions import Module, Permission, check_permission
from app.models.user import User
from app.services.deepseek import deepseek_service
from app.services.ai_agent_controller import ai_agent_controller
import io
import csv
import json
from fastapi import Request
from fastapi.responses import StreamingResponse, JSONResponse
from openpyxl import Workbook, load_workbook
from openpyxl.utils import get_column_letter
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from difflib import get_close_matches
import re

router = APIRouter()

# Example data models
class ITAsset(BaseModel):
    id: Optional[int] = None
    # Core
    name: str
    status: Optional[str] = None
    type: Optional[str] = Field(default=None, description="laptop, desktop, printers, routers, switch, Personal Printers, tablets, cameras")
    manufacture: Optional[str] = None
    model: Optional[str] = None
    host_name: Optional[str] = None
    serial_number: Optional[str] = None
    owner_name: Optional[str] = None
    company: Optional[str] = None
    post_activity: Optional[str] = None
    purchase_date: Optional[str] = None
    purchase_price: Optional[float] = None
    warranty_date: Optional[str] = None
    # Conditional
    accessories: Optional[List[str]] = Field(default=None, description="Mouse, adapter, Screen, keyboard, headphone")
    specs: Optional[Dict[str, Any]] = Field(default=None, description="RAM, CPU, Storage, OS")
    # Media
    image_url: Optional[str] = None
    # Custom fields
    custom_fields: Optional[Dict[str, Any]] = Field(default_factory=dict)

class TelecomRecord(BaseModel):
    id: Optional[int] = None
    providers: Optional[str] = None
    sim_number: Optional[str] = None
    pin_code: Optional[str] = None
    puk_code: Optional[str] = None
    owner_name: Optional[str] = None
    company: Optional[str] = None
    post_activity: Optional[str] = None
    subscription_type: Optional[str] = None
    subscription_cost: Optional[float] = None
    subscription_date: Optional[str] = None
    phone_name: Optional[str] = None
    ram: Optional[str] = None
    storage: Optional[str] = None
    imei: Optional[str] = None
    # Backward compatibility
    provider: Optional[str] = None
    plan_type: Optional[str] = None
    monthly_cost: Optional[float] = None
    contract_end: Optional[str] = None
    # Custom fields
    custom_fields: Optional[Dict[str, Any]] = Field(default_factory=dict)

class Project(BaseModel):
    id: int = None
    name: str
    description: str
    status: str
    assigned_to: int = None

class Task(BaseModel):
    id: Optional[int] = None
    project_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    status: Optional[str] = None
    assignee_id: Optional[int] = None
    due_date: Optional[str] = None

class FinanceRecord(BaseModel):
    id: int = None
    category: str
    amount: float
    transaction_type: str
    date: str

# In-memory storage (replace with database in production)
it_assets_store: Dict[int, ITAsset] = {}
telecom_store: Dict[int, TelecomRecord] = {}
projects_store: Dict[int, Project] = {}
finance_store: Dict[int, FinanceRecord] = {}
tasks_store: Dict[int, Task] = {}

# IT Assets Endpoints
@router.get("/it-assets", response_model=List[ITAsset])
async def list_it_assets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List IT assets"""
    if not check_permission(current_user, Module.IT_ASSETS, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    return list(it_assets_store.values())

# Export route MUST come before {asset_id} route to avoid route matching conflicts
@router.get("/it-assets/export")
async def export_it_assets(
    format: str = Query("xlsx", description="Export format: xlsx or csv"),
    use_ai: bool = Query(True, description="Enable AI optimization"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Export IT assets to CSV/Excel with AI-powered intelligent formatting."""
    try:
        if not check_permission(current_user, Module.IT_ASSETS, Permission.VIEW):
            raise HTTPException(status_code=403, detail="Insufficient permissions")

        # Prepare data for export
        assets_data = []
        for a in it_assets_store.values():
            try:
                specs = a.specs or {}
                asset_dict = {
                    "id": a.id,
                    "name": a.name or "",
                    "type": a.type or "",
                    "status": a.status or "",
                    "manufacture": a.manufacture or "",
                    "model": a.model or "",
                    "host_name": a.host_name or "",
                    "serial_number": a.serial_number or "",
                    "owner_name": a.owner_name or "",
                    "company": a.company or "",
                    "post_activity": a.post_activity or "",
                    "purchase_date": a.purchase_date or "",
                    "purchase_price": a.purchase_price or "",
                    "warranty_date": a.warranty_date or "",
                    "accessories": ";".join(a.accessories) if a.accessories else "",
                    "RAM": specs.get("RAM") or "",
                    "CPU": specs.get("CPU") or "",
                    "Storage": specs.get("Storage") or "",
                    "OS": specs.get("OS") or "",
                    "image_url": a.image_url or "",
                }
                assets_data.append(asset_dict)
            except Exception as e:
                print(f"Error processing asset {a.id if hasattr(a, 'id') else 'unknown'}: {e}")
                continue

        # AI result will be used later in the export process
        ai_export_result = None

        # Define header info first (used for both template and data)
        header_info = [
        ("id", "Asset ID (leave empty for new)", ""),
        ("name", "Asset Name/Description", "Laptop A"),
        ("type", "Asset Type (Laptop/Desktop/Printers/Routers/Switch/Personal Printers/Tablets/Cameras)", "Laptop"),
        ("status", "Status (In Use/Available/Retired/Maintenance/Repair)", "In Use"),
        ("manufacture", "Manufacturer/Brand Name", "Dell"),
        ("model", "Model Number/Name", "Latitude 5520"),
        ("host_name", "Computer Hostname/Network Name", "LAPTOP-ABC123"),
        ("serial_number", "Serial Number/Service Tag", "ABC123XYZ"),
        ("owner_name", "Assigned User/Owner Name", "John Doe"),
        ("company", "Company/Department", "IT Department"),
        ("post_activity", "Post Activity", ""),
        ("purchase_date", "Purchase Date (YYYY-MM-DD)", "2021-01-15"),
        ("purchase_price", "Purchase Price (numeric)", 1200.00),
        ("warranty_date", "Warranty Expiry Date (YYYY-MM-DD)", "2024-01-15"),
        ("accessories", "Accessories (semicolon-separated)", "mouse;adapter;keyboard"),
        ("RAM", "Memory/RAM Specification", "16GB DDR4"),
        ("CPU", "Processor/CPU Specification", "Intel Core i7-11800H"),
        ("Storage", "Storage/HDD/SSD Specification", "512GB SSD"),
        ("OS", "Operating System", "Windows 11 Pro"),
        ("image_url", "Image URL (optional)", ""),
        ]
        headers = [h[0] for h in header_info]

        if format == "xlsx":
            wb = Workbook()
            
            # Check if we have actual assets (check both the store and the data list)
            has_assets = len(it_assets_store) > 0 or len(assets_data) > 0
            
            # Always create Data sheet first (will be the active sheet if assets exist)
            ws = wb.active
            ws.title = "Data"
            
            # Add headers to Data sheet
            for col_idx, h in enumerate(headers, start=1):
                c = ws.cell(row=1, column=col_idx, value=h)
                c.font = Font(bold=True, size=11, color="FFFFFFFF")
                c.fill = PatternFill(start_color="FF0066CC", end_color="FF0066CC", fill_type="solid")
                c.alignment = Alignment(horizontal="center", vertical="center")
                ws.column_dimensions[get_column_letter(col_idx)].width = max(15, len(h) + 3)
            
            # Add actual asset data if we have assets
            if has_assets:
                asset_list = list(it_assets_store.values())
                print(f"DEBUG: Exporting {len(asset_list)} assets from store")
                for row_idx, a in enumerate(asset_list, start=2):
                    specs = a.specs or {}
                    row = [
                        a.id, a.name, a.type, a.status or "", a.manufacture, a.model, a.host_name, a.serial_number, a.owner_name,
                        a.company, a.post_activity, a.purchase_date, a.purchase_price, a.warranty_date,
                        ";".join(a.accessories) if a.accessories else "",
                        specs.get("RAM"), specs.get("CPU"), specs.get("Storage"), specs.get("OS"), a.image_url or ""
                    ]
                    for col_idx, val in enumerate(row, start=1):
                        cell = ws.cell(row=row_idx, column=col_idx, value=val)
                        # Format numbers and dates
                        if headers[col_idx-1] in ("purchase_price",):
                            try:
                                cell.number_format = "#,##0.00"
                            except Exception:
                                pass
                        # Alternate row colors for readability
                        if row_idx % 2 == 0:
                            cell.fill = PatternFill(start_color="FFF9F9F9", end_color="FFF9F9F9", fill_type="solid")
            
            # Create Template sheet as a reference (for future imports)
            tmpl = wb.create_sheet(title="Template", index=0)  # Insert at beginning but Data is still active
            
            # Enhanced instructions for better AI readability (for Template sheet)
            instructions = [
                "IT ASSETS IMPORT TEMPLATE",
                "",
                "INSTRUCTIONS:",
                "1. Fill the data rows below with your IT asset information.",
                "2. Column names MUST be preserved exactly as shown for AI auto-mapping.",
                "3. Date format: YYYY-MM-DD (e.g., 2024-01-15).",
                "4. Price: Enter numeric value only, no currency symbols (e.g., 1200.50).",
                "5. Accessories: Separate multiple items with semicolons (;) - e.g., 'mouse;adapter;keyboard'.",
                "6. Type: Use standard values - laptop, desktop, printer, router, switch, tablet, camera, etc.",
                "7. Status/Post Activity: Common values - in use, available, retired, maintenance, etc.",
                "8. Leave 'id' column empty for new assets (will be auto-generated).",
                "",
                "AI IMPORT NOTES:",
                "- This template is optimized for AI-powered automatic column mapping.",
                "- The AI will recognize column names even if slightly different (e.g., 'Manufacturer' = 'manufacture').",
                "- When importing, the AI will automatically map your columns to the correct fields.",
                "",
            ]
            
            for i, line in enumerate(instructions, start=1):
                cell = tmpl.cell(row=i, column=1, value=line)
                if i == 1:
                    cell.font = Font(bold=True, size=14, color="FF0066CC")
                elif line.startswith("INSTRUCTIONS:") or line.startswith("AI IMPORT"):
                    cell.font = Font(bold=True, size=11)
            
            header_row = len(instructions) + 3
            
            # Header row with column names (using the header_info defined earlier)
            for col_idx, (col_name, description, example) in enumerate(header_info, start=1):
                # Column name header
                c = tmpl.cell(row=header_row, column=col_idx, value=col_name)
                c.font = Font(bold=True, size=11, color="FFFFFFFF")
                c.fill = PatternFill(start_color="FF0066CC", end_color="FF0066CC", fill_type="solid")
                c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                tmpl.column_dimensions[get_column_letter(col_idx)].width = max(15, len(col_name) + 3)
                
                # Description row (optional, can be hidden)
                desc_cell = tmpl.cell(row=header_row + 1, column=col_idx, value=description)
                desc_cell.font = Font(size=9, italic=True, color="FF666666")
                desc_cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                desc_cell.fill = PatternFill(start_color="FFF5F5F5", end_color="FFF5F5F5", fill_type="solid")
            
            # Sample data rows with examples (includes status field)
            sample_rows = [
                ["", "Dell Laptop - Engineering", "Laptop", "In Use", "Dell", "Latitude 5520", "LAPTOP-ENG-001", "DL123456789", "John Doe", "Engineering", "", "2021-01-15", 1200.00, "2024-01-15", "mouse;adapter;laptop bag", "16GB DDR4", "Intel Core i7-11800H", "512GB SSD", "Windows 11 Pro", ""],
                ["", "HP Desktop - Finance", "Desktop", "In Use", "HP", "EliteDesk 800", "DESKTOP-FIN-002", "HP987654321", "Jane Smith", "Finance", "", "2020-06-10", 850.00, "2023-06-10", "keyboard;mouse;monitor", "8GB DDR4", "Intel Core i5-10500", "256GB SSD", "Windows 10 Pro", ""],
                ["", "Canon Printer - Office", "Printers", "In Use", "Canon", "PIXMA TR8620", "PRINTER-OFF-003", "CN456789012", "Office Admin", "General Office", "", "2022-03-20", 250.00, "2025-03-20", "ink cartridges", "", "", "", "", ""],
            ]
            
            for row_idx, sample_data in enumerate(sample_rows, start=header_row + 2):
                for col_idx, val in enumerate(sample_data, start=1):
                    cell = tmpl.cell(row=row_idx, column=col_idx, value=val)
                    # Column indices after adding status: purchase_price=13, purchase_date=12, warranty_date=14
                    if col_idx == 13:  # purchase_price column
                        cell.number_format = "#,##0.00"
                    elif col_idx in [12, 14]:  # date columns (purchase_date, warranty_date)
                        cell.number_format = "yyyy-mm-dd"
                    # Alternate row colors for readability
                    if row_idx % 2 == 0:
                        cell.fill = PatternFill(start_color="FFF9F9F9", end_color="FFF9F9F9", fill_type="solid")
            
            # Freeze panes at header
            try:
                tmpl.freeze_panes = tmpl[f"A{header_row + 2}"]
            except Exception as e:
                print(f"Warning: Could not freeze panes: {e}")
                pass
            
            # Add data validation hints (Excel data validation)
            # Note: openpyxl data validation is limited, but we can add comments
            try:
                for col_idx, (col_name, description, example) in enumerate(header_info, start=1):
                    try:
                        if col_name == "type":
                            # Add comment for type field
                            comment = "Valid types: laptop, desktop, printer, router, switch, tablet, camera, Personal Printers"
                            tmpl.cell(row=header_row, column=col_idx).comment = comment
                        elif col_name == "post_activity":
                            comment = "Common values: in use, available, retired, maintenance, repair"
                            tmpl.cell(row=header_row, column=col_idx).comment = comment
                    except Exception as e:
                        # Comments are optional, continue if they fail
                        print(f"Warning: Could not add comment to column {col_name}: {e}")
                        pass
            except Exception as e:
                print(f"Warning: Could not add comments: {e}")
                pass

            # Note: Data sheet with actual assets was already created above if assets exist
            # This section only applies to the Template sheet
            
            # Ensure Data sheet is active when opening the file
            if "Data" in wb.sheetnames:
                wb.active = wb["Data"]

            # Apply AI-optimized column ordering and formatting if enabled
            ai_export_result = None
            if use_ai and assets_data and len(assets_data) > 0:
                try:
                    export_request = {
                        "data": assets_data[:100],  # Sample for AI analysis (first 100 assets)
                        "format": "xlsx",
                        "filters": {},
                        "template": None
                    }
                    # AI export optimization (optional - don't fail if AI service is unavailable)
                    # Note: AI optimization is disabled by default to avoid errors
                    # Uncomment below to enable AI optimization
                    # ai_export_result = await ai_agent_controller.process_export_request(export_request, ai_mode="deepseek")
                    # if ai_export_result and ai_export_result.get("template"):
                    #     ai_template = ai_export_result.get("template", {})
                    #     if ai_template.get("columns"):
                    #         pass
                except Exception as e:
                    # AI optimization failed - continue without it (non-critical)
                    print(f"AI export optimization skipped: {e}")
                    import traceback
                    print(traceback.format_exc())
                    ai_export_result = None

            stream = io.BytesIO()
            try:
                wb.save(stream)
                stream.seek(0)
            except Exception as e:
                import traceback
                error_details = traceback.format_exc()
                print(f"Error saving workbook: {error_details}")
                raise HTTPException(status_code=500, detail=f"Failed to generate Excel file: {str(e)}")
            
            # Add AI metadata to response headers if available
            filename = "it_assets.xlsx" if len(assets_data) > 0 else "it_assets_template.xlsx"
            headers_dict = {"Content-Disposition": f"attachment; filename={filename}"}
            if use_ai and ai_export_result:
                try:
                    quality_score = ai_export_result.get("quality_report", {}).get("quality_score", 0)
                    if quality_score:
                        headers_dict["X-AI-Quality-Score"] = str(quality_score)
                except:
                    pass
            
            return StreamingResponse(
                stream, 
                media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", 
                headers=headers_dict
            )

        # CSV export
        else:
            # Use BytesIO for proper binary streaming
            output = io.BytesIO()
            fieldnames = [
                "id","name","type","status","manufacture","model","host_name","serial_number","owner_name","company","post_activity","purchase_date","purchase_price","warranty_date","accessories","RAM","CPU","Storage","OS","image_url"
            ]
            # Write CSV content as UTF-8 bytes
            csv_content = io.StringIO()
            writer = csv.DictWriter(csv_content, fieldnames=fieldnames)
            writer.writeheader()
            for a in it_assets_store.values():
                try:
                    specs = a.specs or {}
                    writer.writerow({
                        "id": a.id or "", "name": a.name or "", "type": a.type or "", "status": a.status or "",
                        "manufacture": a.manufacture or "", "model": a.model or "",
                        "host_name": a.host_name or "", "serial_number": a.serial_number or "", "owner_name": a.owner_name or "",
                        "company": a.company or "", "post_activity": a.post_activity or "", "purchase_date": a.purchase_date or "",
                        "purchase_price": a.purchase_price or "", "warranty_date": a.warranty_date or "",
                        "accessories": ";".join(a.accessories) if a.accessories else "",
                        "RAM": specs.get("RAM") or "", "CPU": specs.get("CPU") or "", "Storage": specs.get("Storage") or "", "OS": specs.get("OS") or "",
                        "image_url": a.image_url or "",
                    })
                except Exception as e:
                    print(f"Error writing asset to CSV: {e}")
                    continue
            # Convert string to bytes
            csv_bytes = csv_content.getvalue().encode('utf-8')
            output.write(csv_bytes)
            output.seek(0)
            return StreamingResponse(
                output, 
                media_type="text/csv; charset=utf-8", 
                headers={"Content-Disposition": "attachment; filename=it_assets.csv"}
            )
    
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"Export error: {error_details}")
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")

@router.get("/it-assets/{asset_id}", response_model=ITAsset)
async def get_it_asset(
    asset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a single IT asset by ID"""
    if not check_permission(current_user, Module.IT_ASSETS, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    if asset_id not in it_assets_store:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    return it_assets_store[asset_id]

@router.post("/it-assets", response_model=ITAsset)
async def create_it_asset(
    asset: ITAsset,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create IT asset"""
    if not check_permission(current_user, Module.IT_ASSETS, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    asset_id = max(it_assets_store.keys(), default=0) + 1
    asset.id = asset_id
    it_assets_store[asset_id] = asset
    return asset

@router.post("/it-assets/import")
async def import_it_assets(
    file: UploadFile = FastAPIFile(...),
    model: Optional[str] = None,
    dry_run: bool = False,
    use_ai: bool = True,
    ai_mode: str = "ensemble",
    validation_level: str = "moderate",
    auto_correct: bool = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    request: Request = None,
):
    """Import IT assets from Excel/CSV with AI-powered intelligent mapping and validation"""
    if not check_permission(current_user, Module.IT_ASSETS, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")

    content = await file.read()
    text_sample = content[:20000].decode(errors="ignore")

    # Read dry_run from form data (overrides function parameter if provided)
    actual_dry_run = dry_run
    client_mapping = None
    try:
        if request is not None:
            form = await request.form()
            # Read dry_run from form
            if "dry_run" in form:
                dry_run_val = form.get("dry_run")
                if isinstance(dry_run_val, str):
                    actual_dry_run = dry_run_val.lower() in ("true", "1", "yes")
                elif isinstance(dry_run_val, bool):
                    actual_dry_run = dry_run_val
            
            # Check if client provided an explicit mapping in the form (mapping preview/confirmation)
            if "mapping" in form:
                mapping_val = form.get("mapping")
                if hasattr(mapping_val, "read"):
                    try:
                        client_mapping = json.loads((await mapping_val.read()).decode())
                    except Exception:
                        client_mapping = None
                else:
                    try:
                        client_mapping = json.loads(str(mapping_val))
                    except Exception:
                        client_mapping = None
    except Exception as e:
        print(f"Error reading form data: {e}")
        client_mapping = None

    # Use actual_dry_run instead of dry_run parameter
    dry_run = actual_dry_run

    # Parse CSV or Excel file to get column names for fuzzy matching
    rows = []
    file_extension = file.filename.split('.')[-1].lower() if file.filename else 'csv'
    
    try:
        if file_extension in ['xlsx', 'xls']:
            # Handle Excel files
            wb = load_workbook(io.BytesIO(content), data_only=True)
            # Try to find the data sheet (prefer "Data" sheet, then first sheet)
            ws = None
            if "Data" in wb.sheetnames:
                ws = wb["Data"]
            elif "Template" in wb.sheetnames:
                # If only Template sheet exists, use it but skip instruction rows
                ws = wb["Template"]
            else:
                ws = wb.active
            
            # Find header row (first non-empty row with data)
            header_row = None
            for row_idx in range(1, min(ws.max_row + 1, 50)):  # Check first 50 rows
                row_values = [cell.value for cell in ws[row_idx]]
                if any(v and str(v).strip() and str(v).lower() not in ['instructions:', 'it assets', 'template', ''] for v in row_values):
                    # Check if this looks like a header row (has common field names)
                    row_lower = [str(v).lower() if v else '' for v in row_values]
                    if any(keyword in ' '.join(row_lower) for keyword in ['name', 'type', 'manufacture', 'serial', 'model', 'host']):
                        header_row = row_idx
                        break
            
            if header_row is None:
                header_row = 1  # Fallback to first row
            
            # Extract headers
            headers = [cell.value for cell in ws[header_row]]
            headers = [str(h).strip() if h else f"Column{idx+1}" for idx, h in enumerate(headers)]
            
            # Extract data rows
            for row_idx in range(header_row + 1, ws.max_row + 1):
                row_values = [cell.value for cell in ws[row_idx]]
                # Skip empty rows
                if not any(v for v in row_values if v and str(v).strip()):
                    continue
                # Convert to dict
                row_dict = {}
                for col_idx, header in enumerate(headers):
                    if col_idx < len(row_values):
                        val = row_values[col_idx]
                        # Convert dates to strings
                        if hasattr(val, 'strftime'):
                            val = val.strftime('%Y-%m-%d')
                        elif val is not None:
                            val = str(val).strip()
                        else:
                            val = ""
                        row_dict[header] = val
                if row_dict:
                    rows.append(row_dict)
            
            if not rows:
                return JSONResponse(status_code=400, content={"detail": "No data rows found in Excel file. Make sure your data is in the 'Data' sheet or the active sheet."})
        else:
            # Handle CSV files
            decoded = content.decode('utf-8-sig')  # Handle BOM
            reader = csv.DictReader(io.StringIO(decoded))
            rows = list(reader)
            if not rows:
                return JSONResponse(status_code=400, content={"detail": "No data rows found in CSV file"})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JSONResponse(status_code=400, content={"detail": f"Failed to parse file ({file_extension}): {str(e)}"})

    # Use AI Agent Controller for intelligent import processing
    ai_mapping = None
    translated_headers = None
    ai_validation_result = None
    ai_recommendations = []
    
    if use_ai and rows:
        try:
            # Prepare file content for AI analysis
            file_content_str = ""
            if file_extension in ['xlsx', 'xls']:
                # Convert Excel rows to CSV-like string for AI
                if rows:
                    headers = list(rows[0].keys())
                    file_content_str = ",".join(headers) + "\n"
                    for row in rows[:20]:  # First 20 rows for analysis
                        file_content_str += ",".join([str(row.get(h, "")) for h in headers]) + "\n"
            else:
                # For CSV, use decoded content
                try:
                    file_content_str = content.decode('utf-8-sig')[:5000]  # First 5000 chars
                except:
                    file_content_str = str(rows[:10])
            
            # Prepare AI import request
            import_request = {
                "file_content": file_content_str,
                "file_type": "excel" if file_extension in ['xlsx', 'xls'] else "csv",
                "module": "IT_ASSETS",
                "validation_level": validation_level,
                "auto_correct": auto_correct,
                "mapping_preferences": {}
            }
            
            # Process through AI agent controller
            ai_result = await ai_agent_controller.process_import_request(import_request, ai_mode=ai_mode)
            
            # Extract AI-generated mapping
            if ai_result.get("mapping") and ai_result["mapping"].get("mappings"):
                ai_mapping = ai_result["mapping"]["mappings"]
            elif ai_result.get("mapping") and isinstance(ai_result["mapping"], dict):
                # Handle different mapping formats
                ai_mapping = ai_result["mapping"].get("mapping") or ai_result["mapping"].get("mappings") or {}
            
            # Get validation results
            ai_validation_result = ai_result.get("validation", {})
            ai_recommendations = ai_result.get("recommendations", [])
            
            print(f"AI Import Analysis: Mapping confidence: {ai_result.get('mapping', {}).get('confidence', 0)}, Validation score: {ai_validation_result.get('validation_score', 0)}")
            
        except Exception as e:
            print(f"AI agent import processing failed: {e}, falling back to standard AI mapping")
            # Fall back to standard AI mapping
            use_ai = False
    
    # Fallback to standard AI mapping if AI agent didn't provide mapping
    if not ai_mapping:
        try:
            # Extract actual column names from rows for better context
            column_names = list(rows[0].keys()) if rows else []
            columns_str = ", ".join(column_names)
            sample_values = {}
            if rows:
                for col in column_names[:10]:
                    sample_values[col] = rows[0].get(col, "")

            # Support optional translate and auto_fit query parameters via request query params
            translate_to = None
            auto_fit = True
            try:
                # Read optional query params from request if provided
                if request is not None:
                    q = request.query_params
                    translate_to = q.get("translate_to") if "translate_to" in q else None
                    auto_fit = q.get("auto_fit", "true").lower() != "false"
            except Exception:
                pass

            # If AI should run (auto_fit true), ask the AI service for mapping
            if auto_fit or use_ai:
                try:
                    ai_resp = await deepseek_service.map_and_translate_columns(
                        column_names=column_names,
                        sample_values=sample_values,
                        model=model,
                        translate_to=translate_to,
                    )
                    # ai_resp may contain mapping and translated_headers
                    if isinstance(ai_resp, dict) and "mapping" in ai_resp:
                        ai_mapping = ai_resp.get("mapping") or {}
                        translated_headers = ai_resp.get("translated_headers")
                except Exception as e:
                    print(f"AI mapping error: {e}")
                    ai_mapping = None
        except Exception as e:
            print(f"AI mapping failed, using fuzzy fallback: {e}")
            ai_mapping = None

    # Prefer client-provided mapping when present (admin confirmed mapping)
    if client_mapping:
        ai_mapping = client_mapping
    
    # If AI mapping still empty, generate a smart fuzzy fallback mapping
    if not ai_mapping:
        ai_mapping = {}
        column_names = list(rows[0].keys()) if rows else []
        target_fields = ["name", "type", "manufacture", "model", "host_name", "serial_number", 
                        "owner_name", "company", "post_activity", "purchase_date", "purchase_price", 
                        "warranty_date", "accessories", "image_url"]
        
        for col in column_names:
            col_lower = col.lower().replace(" ", "_").replace("-", "_")
            # Direct match
            if col_lower in target_fields:
                ai_mapping[col] = col_lower
            else:
                # Fuzzy match
                try:
                    matches = get_close_matches(col_lower, target_fields, n=1, cutoff=0.6)
                    if matches:
                        ai_mapping[col] = matches[0]
                except Exception:
                    pass

    # Basic CSV parse fallback
    # Define a reusable mapping function that works on a specific row
    def map_field_for_row(row: Dict[str, Any], target_field: str):
        # If mapping provided a mapping, find source column for this target
        if ai_mapping:
            for src, tgt in ai_mapping.items():
                if tgt == target_field:
                    # return exact match from row (case-sensitive keys as in CSV)
                    if src in row:
                        return row.get(src)
                    # try case-insensitive match
                    for k in row.keys():
                        if k.lower() == src.lower():
                            return row.get(k)
        # Fallback: look for common synonyms
        lower_map = {k.lower(): k for k in row.keys()}
        synonyms = {
            "host_name": ["hostname", "host_name", "host"],
            "serial_number": ["serial", "serial_number", "serial number"],
            "owner_name": ["owner", "owner_name"],
            "purchase_price": ["price", "purchase_price", "cost"],
            "purchase_date": ["purchase date", "purchase_date", "date"],
            "manufacture": ["manufacturer", "manufacture", "brand"],
            "post_activity": ["post", "activity", "post_activity"]
        }
        keys_to_try = synonyms.get(target_field, [])
        for key in keys_to_try:
            if key in lower_map:
                return row.get(lower_map[key])
        # Final fuzzy match
        try:
            matches = get_close_matches(target_field.replace("_", " "), [k.lower() for k in row.keys()], n=1, cutoff=0.7)
            if matches:
                matched_key = matches[0]
                return row.get(lower_map.get(matched_key, matched_key))
        except Exception:
            pass
        return None

    # Apply AI data corrections if enabled
    if use_ai and auto_correct and ai_validation_result:
        validation_issues = ai_validation_result.get("issues", [])
        validation_warnings = ai_validation_result.get("warnings", [])
        # AI validation results can be used to improve data quality during import

    # If dry_run was requested, return proposed mapping and sample parsed rows
    if dry_run:
        sample_parsed = []
        # Show up to 10 rows for preview
        for row in rows[:10]:
            # Extract all fields that will be imported, using the mapping
            parsed = {}
            # Include all original columns plus mapped fields
            for key, value in row.items():
                parsed[key] = value
            
            # Also add mapped field names for clarity
            mapped_fields = {}
            for target_field in ["name", "type", "manufacture", "model", "host_name", "serial_number", 
                               "owner_name", "company", "post_activity", "purchase_date", "purchase_price", 
                               "warranty_date", "accessories", "RAM", "CPU", "Storage", "OS", "image_url"]:
                mapped_value = map_field_for_row(row, target_field)
                if mapped_value is not None:
                    mapped_fields[f"mapped_{target_field}"] = mapped_value
            
            # Merge mapped fields into parsed
            parsed.update(mapped_fields)
            sample_parsed.append(parsed)

        response_content = {
            "proposed_mapping": ai_mapping,
            "sample": sample_parsed,
            "translated_headers": translated_headers,
            "total_rows": len(rows),
            "sample_count": len(sample_parsed),
            "dry_run": True  # Explicitly mark as preview only
        }
        
        # Add AI analysis results if available
        if ai_validation_result:
            response_content["ai_validation"] = {
                "validation_score": ai_validation_result.get("validation_score", 0),
                "warnings": ai_validation_result.get("warnings", []),
                "issues": ai_validation_result.get("issues", [])
            }
        if ai_recommendations:
            response_content["ai_recommendations"] = ai_recommendations
        
        print(f"PREVIEW MODE: Returning preview data only. {len(sample_parsed)} sample rows, {len(rows)} total rows in file. NO ASSETS WILL BE IMPORTED.")
        return response_content
    

    # Otherwise perform full import
    imported = []
    try:
        errors = []
        # Track existing assets to prevent duplicates (by serial number or name+manufacture+model)
        existing_serials = {}
        existing_combos = {}
        for asset in it_assets_store.values():
            # Index by serial number (case-insensitive)
            if asset.serial_number:
                existing_serials[asset.serial_number.lower().strip()] = asset.id
            # Index by name + manufacture + model combination
            if asset.name and asset.manufacture and asset.model:
                combo_key = (asset.name.strip(), asset.manufacture.strip(), asset.model.strip())
                existing_combos[combo_key] = asset.id
        
        print(f"Starting import of {len(rows)} rows...")
        for idx, row in enumerate(rows, start=1):
            try:
                # Skip empty rows
                if not row or all(not v or (isinstance(v, str) and not v.strip()) for v in row.values() if v is not None):
                    errors.append(f"Row {idx}: Empty row skipped")
                    continue
                
                # Enhanced AI-powered field extraction with multiple fallbacks
                name = map_field_for_row(row, "name") or row.get("name") or row.get("Name") or row.get("Asset Name") or row.get("Description") or None
                asset_type = map_field_for_row(row, "type") or row.get("type") or row.get("Type") or row.get("Asset Type") or None
                manufacture = map_field_for_row(row, "manufacture") or row.get("manufacture") or row.get("Manufacturer") or row.get("Brand") or row.get("Maker") or None
                model = map_field_for_row(row, "model") or row.get("model") or row.get("Model") or row.get("Model Number") or None
                host_name = map_field_for_row(row, "host_name") or row.get("host_name") or row.get("HostName") or row.get("Hostname") or row.get("Computer Name") or None
                serial_number = map_field_for_row(row, "serial_number") or row.get("serial_number") or row.get("Serial") or row.get("Serial Number") or row.get("S/N") or None
                owner_name = map_field_for_row(row, "owner_name") or row.get("owner_name") or row.get("Owner") or row.get("Assigned To") or row.get("User") or None
                company = map_field_for_row(row, "company") or row.get("company") or row.get("Company") or row.get("Department") or None
                post_activity = map_field_for_row(row, "post_activity") or row.get("post_activity") or row.get("Post") or row.get("Activity") or row.get("Status") or row.get("State") or "available"
                
                # Check for duplicates before creating
                is_duplicate = False
                duplicate_reason = None
                
                # Check by serial number (most reliable)
                if serial_number:
                    serial_lower = serial_number.lower().strip()
                    if serial_lower in existing_serials:
                        is_duplicate = True
                        duplicate_reason = f"Serial number '{serial_number}' already exists (Asset ID: {existing_serials[serial_lower]})"
                
                # Check by name + manufacture + model combination (fallback)
                if not is_duplicate and name and manufacture and model:
                    combo_key = (name.strip(), manufacture.strip(), model.strip())
                    if combo_key in existing_combos:
                        is_duplicate = True
                        duplicate_reason = f"Asset with same name, manufacturer, and model already exists (Asset ID: {existing_combos[combo_key]})"
                
                if is_duplicate:
                    errors.append(f"Row {idx}: Skipped duplicate - {duplicate_reason}")
                    print(f"Skipping duplicate asset at row {idx}: {duplicate_reason}")
                    continue
                
                # Generate new asset ID only if not a duplicate
                asset_id = max(it_assets_store.keys(), default=0) + 1
                if not name:
                    name = f"Asset {asset_id}"
                
                # Handle dates with multiple formats
                purchase_date = map_field_for_row(row, "purchase_date") or row.get("purchase_date") or row.get("Purchase Date") or row.get("Date Purchased") or None
                warranty_date = map_field_for_row(row, "warranty_date") or row.get("warranty_date") or row.get("Warranty Date") or row.get("Warranty Expiry") or None
                
                # Handle price - remove currency symbols and convert to float
                purchase_price_raw = map_field_for_row(row, "purchase_price") or row.get("purchase_price") or row.get("Price") or row.get("Cost") or None
                purchase_price = None
                if purchase_price_raw:
                    try:
                        price_str = str(purchase_price_raw).replace("$", "").replace(",", "").replace("€", "").replace("£", "").strip()
                        purchase_price = float(price_str) if price_str else None
                    except:
                        purchase_price = None
                
                # Handle accessories - support both semicolon and comma separation
                accessories_raw = map_field_for_row(row, "accessories") or row.get("accessories") or row.get("Accessories") or ""
                accessories = None
                if accessories_raw:
                    if ";" in str(accessories_raw):
                        accessories = [a.strip() for a in str(accessories_raw).split(";") if a.strip()]
                    elif "," in str(accessories_raw):
                        accessories = [a.strip() for a in str(accessories_raw).split(",") if a.strip()]
                    else:
                        accessories = [str(accessories_raw).strip()] if str(accessories_raw).strip() else None
                
                # Handle specs - check multiple column name variations
                specs = {}
                for spec_key in ["RAM", "ram", "Memory"]:
                    if row.get(spec_key):
                        specs["RAM"] = row.get(spec_key)
                        break
                for spec_key in ["CPU", "cpu", "Processor"]:
                    if row.get(spec_key):
                        specs["CPU"] = row.get(spec_key)
                        break
                for spec_key in ["Storage", "storage", "Hard Drive", "HDD", "SSD"]:
                    if row.get(spec_key):
                        specs["Storage"] = row.get(spec_key)
                        break
                for spec_key in ["OS", "os", "Operating System"]:
                    if row.get(spec_key):
                        specs["OS"] = row.get(spec_key)
                        break
                
                image_url = map_field_for_row(row, "image_url") or row.get("image_url") or row.get("Image") or row.get("Image URL") or None
                
                asset = ITAsset(
                    id=asset_id,
                    name=name,
                    type=asset_type,
                    manufacture=manufacture,
                    model=model,
                    host_name=host_name,
                    serial_number=serial_number,
                    owner_name=owner_name,
                    company=company,
                    post_activity=post_activity,
                    purchase_date=purchase_date,
                    purchase_price=purchase_price,
                    warranty_date=warranty_date,
                    accessories=accessories,
                    specs=specs if specs else None,
                    image_url=image_url,
                    custom_fields={}
                )
                it_assets_store[asset_id] = asset
                imported.append(asset)
                
                # Update tracking dictionaries to prevent duplicates within the same import
                if serial_number:
                    existing_serials[serial_number.lower().strip()] = asset_id
                if name and manufacture and model:
                    existing_combos[(name.strip(), manufacture.strip(), model.strip())] = asset_id
            except Exception as e:
                error_msg = f"Row {idx}: {str(e)}"
                errors.append(error_msg)
                print(f"Error importing row {idx}: {e}")
                import traceback
                print(traceback.format_exc())
                continue
        
        response_content = {
            "imported": len(imported),
            "success": len(imported) > 0,
            "total_rows": len(rows),
            "errors": errors if errors else None,
            "skipped": len(rows) - len(imported) - len(errors) if errors else len(rows) - len(imported)
        }
        
        # Add detailed logging
        print(f"Import Summary: {len(imported)} imported, {len(errors)} errors, {len(rows)} total rows")
        if len(imported) == 0 and len(errors) == 0:
            print(f"WARNING: No assets imported and no errors reported. Rows count: {len(rows)}")
            if len(rows) == 0:
                response_content["errors"] = ["No data rows found in file"]
            else:
                response_content["errors"] = [f"Failed to import {len(rows)} row(s). Check data format and mapping."]
        
        # Add AI analysis results if available
        if ai_validation_result:
            response_content["ai_validation"] = {
                "validation_score": ai_validation_result.get("validation_score", 0),
                "warnings": ai_validation_result.get("warnings", []),
                "issues": ai_validation_result.get("issues", [])
            }
        if ai_recommendations:
            response_content["ai_recommendations"] = ai_recommendations
        if ai_mapping:
            response_content["mapping_used"] = ai_mapping
        
        return JSONResponse(status_code=200, content=response_content)
    except Exception as e:
        print(f"Import error: {e}")
        return JSONResponse(status_code=400, content={"detail": f"Import failed: {e}"})

@router.put("/it-assets/{asset_id}", response_model=ITAsset)
async def update_it_asset(
    asset_id: int,
    asset: ITAsset,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update IT asset"""
    if not check_permission(current_user, Module.IT_ASSETS, Permission.EDIT):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    if asset_id not in it_assets_store:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    asset.id = asset_id
    it_assets_store[asset_id] = asset
    return asset

@router.delete("/it-assets/{asset_id}")
async def delete_it_asset(
    asset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete IT asset"""
    try:
        # Check permissions
        if not check_permission(current_user, Module.IT_ASSETS, Permission.DELETE):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        
        # Convert asset_id to int if it's a string
        asset_id = int(asset_id)
        
        # Check if asset exists
        if asset_id not in it_assets_store:
            print(f"Delete failed: Asset {asset_id} not found in store. Available IDs: {list(it_assets_store.keys())}")
            raise HTTPException(status_code=404, detail=f"Asset {asset_id} not found")
        
        # Delete the asset
        deleted_asset = it_assets_store.pop(asset_id, None)
        if deleted_asset:
            print(f"Successfully deleted asset {asset_id}: {deleted_asset.name}")
            return {"message": "Asset deleted successfully", "deleted_id": asset_id}
        else:
            print(f"Warning: Asset {asset_id} was not in store when trying to delete")
            raise HTTPException(status_code=404, detail="Asset not found")
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"Delete error: {error_details}")
        raise HTTPException(status_code=500, detail=f"Failed to delete asset: {str(e)}")

# Telecom Endpoints
@router.get("/telecom", response_model=List[TelecomRecord])
async def list_telecom(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List telecom records"""
    if not check_permission(current_user, Module.TELECOM, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    return list(telecom_store.values())

@router.post("/telecom", response_model=TelecomRecord)
async def create_telecom(
    record: TelecomRecord,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create telecom record (Admin only)"""
    if not check_permission(current_user, Module.TELECOM, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    record_id = max(telecom_store.keys(), default=0) + 1
    record.id = record_id
    telecom_store[record_id] = record
    return record

@router.delete("/telecom/{record_id}")
async def delete_telecom(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.TELECOM, Permission.DELETE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    if record_id not in telecom_store:
        raise HTTPException(status_code=404, detail="Record not found")
    del telecom_store[record_id]
    return {"message": "Deleted"}

@router.post("/telecom/import")
async def import_telecom(
    file: UploadFile = FastAPIFile(...),
    model: Optional[str] = None,
    dry_run: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    request: Request = None,
):
    if not check_permission(current_user, Module.TELECOM, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    content = await file.read()
    
    # Check if client provided an explicit mapping
    client_mapping = None
    try:
        if request is not None:
            form = await request.form()
            if "mapping" in form:
                mapping_val = form.get("mapping")
                if hasattr(mapping_val, "read"):
                    try:
                        client_mapping = json.loads((await mapping_val.read()).decode())
                    except Exception:
                        client_mapping = None
                else:
                    try:
                        client_mapping = json.loads(str(mapping_val))
                    except Exception:
                        client_mapping = None
    except Exception:
        client_mapping = None

    # Parse CSV first
    try:
        decoded = content.decode()
        reader = csv.DictReader(io.StringIO(decoded))
        rows = list(reader)
        if not rows:
            return JSONResponse(status_code=400, content={"detail": "No data rows found in file"})
    except Exception as e:
        return JSONResponse(status_code=400, content={"detail": f"Failed to parse CSV: {e}"})

    # Ask AI for mapping
    ai_mapping = None
    translated_headers = None
    try:
        column_names = list(rows[0].keys()) if rows else []
        columns_str = ", ".join(column_names)
        sample_values = {}
        if rows:
            for col in column_names[:10]:
                sample_values[col] = rows[0].get(col, "")

        translate_to = None
        auto_fit = True
        try:
            if request is not None:
                q = request.query_params
                translate_to = q.get("translate_to") if "translate_to" in q else None
                auto_fit = q.get("auto_fit", "true").lower() != "false"
        except Exception:
            pass

        if auto_fit:
            try:
                ai_resp = await deepseek_service.map_and_translate_columns(
                    column_names=column_names,
                    sample_values=sample_values,
                    model=model,
                    translate_to=translate_to,
                )
                if isinstance(ai_resp, dict) and "mapping" in ai_resp:
                    ai_mapping = ai_resp.get("mapping") or {}
                    translated_headers = ai_resp.get("translated_headers")
                else:
                    ai_mapping = None
            except Exception as e:
                print(f"AI mapping error (telecom): {e}")
                ai_mapping = None
    except Exception as e:
        print(f"AI mapping failed, using fuzzy fallback: {e}")
        ai_mapping = None

    # Prefer client-provided mapping when present
    if client_mapping:
        ai_mapping = client_mapping
    
    # If AI mapping still empty, generate smart fuzzy fallback
    if not ai_mapping:
        ai_mapping = {}
        column_names = list(rows[0].keys()) if rows else []
        target_fields = ["providers", "sim_number", "pin_code", "puk_code", "owner_name", "company", 
                        "post_activity", "subscription_type", "subscription_cost", "subscription_date", 
                        "phone_name", "ram", "storage", "imei"]
        
        for col in column_names:
            col_lower = col.lower().replace(" ", "_").replace("-", "_")
            if col_lower in target_fields:
                ai_mapping[col] = col_lower
            else:
                try:
                    matches = get_close_matches(col_lower, target_fields, n=1, cutoff=0.6)
                    if matches:
                        ai_mapping[col] = matches[0]
                except Exception:
                    pass

    # Define a reusable mapping function for row processing
    def map_field_for_row(row: Dict[str, Any], target_field: str):
        if ai_mapping:
            for src, tgt in ai_mapping.items():
                if tgt == target_field:
                    if src in row:
                        return row.get(src)
                    for k in row.keys():
                        if k.lower() == src.lower():
                            return row.get(k)
        # Fallback with synonyms
        lower_map = {k.lower(): k for k in row.keys()}
        synonyms = {
            "sim_number": ["sim", "sim_number", "sim number", "phone"],
            "subscription_cost": ["cost", "subscription_cost", "monthly", "price"],
            "imei": ["imei", "IMEI"],
        }
        keys_to_try = synonyms.get(target_field, [])
        for key in keys_to_try:
            if key in lower_map:
                return row.get(lower_map[key])
        # Fuzzy match
        try:
            matches = get_close_matches(target_field.replace("_", " "), [k.lower() for k in row.keys()], n=1, cutoff=0.7)
            if matches:
                return row.get(lower_map.get(matches[0], matches[0]))
        except Exception:
            pass
        return None

    if dry_run:
        sample_parsed = []
        for row in rows[:5]:
            parsed = {
                "providers": map_field_for_row(row, "providers") or row.get("providers"),
                "sim_number": map_field_for_row(row, "sim_number") or row.get("sim_number"),
                "owner_name": map_field_for_row(row, "owner_name") or row.get("owner_name"),
                "company": map_field_for_row(row, "company") or row.get("company"),
                "subscription_type": map_field_for_row(row, "subscription_type") or row.get("subscription_type"),
                "subscription_cost": (lambda v: float(v) if v and str(v).strip() else None)(map_field_for_row(row, "subscription_cost") or row.get("subscription_cost"))
            }
            sample_parsed.append(parsed)
        return {"proposed_mapping": ai_mapping, "sample": sample_parsed, "translated_headers": translated_headers}

    # Otherwise perform full import
    imported = []
    try:
        for row in rows:
            record_id = max(telecom_store.keys(), default=0) + 1
            rec = TelecomRecord(
                id=record_id,
                providers=map_field_for_row(row, "providers") or row.get("providers") or row.get("Providers"),
                sim_number=map_field_for_row(row, "sim_number") or row.get("sim_number") or row.get("SIM") or row.get("Sim number"),
                pin_code=map_field_for_row(row, "pin_code") or row.get("PIN") or row.get("pin_code"),
                puk_code=map_field_for_row(row, "puk_code") or row.get("PUK") or row.get("puk_code"),
                owner_name=map_field_for_row(row, "owner_name") or row.get("owner_name") or row.get("Owner"),
                company=map_field_for_row(row, "company") or row.get("company") or row.get("Company"),
                post_activity=map_field_for_row(row, "post_activity") or row.get("post_activity") or row.get("Post") or row.get("Activity"),
                subscription_type=map_field_for_row(row, "subscription_type") or row.get("subscription_type") or row.get("Subscription Type"),
                subscription_cost=(lambda v: float(v) if v and str(v).strip() else None)(map_field_for_row(row, "subscription_cost") or row.get("subscription_cost")),
                subscription_date=map_field_for_row(row, "subscription_date") or row.get("subscription_date") or row.get("Subscription Date"),
                phone_name=map_field_for_row(row, "phone_name") or row.get("phone_name") or row.get("Phone"),
                ram=row.get("RAM"), storage=row.get("Storage"), imei=map_field_for_row(row, "imei") or row.get("IMEI"),
                custom_fields={}
            )
            telecom_store[record_id] = rec
            imported.append(rec)
        return JSONResponse(status_code=200, content={"imported": len(imported), "success": True})
    except Exception as e:
        print(f"Import error: {e}")
        return JSONResponse(status_code=400, content={"detail": f"Import failed: {e}"})

@router.get("/telecom/export")
async def export_telecom(
    format: str = "csv",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.TELECOM, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    if format == "xlsx":
        wb = Workbook()
        tmpl = wb.active
        tmpl.title = "Template"
        instruction = [
            "Instructions:",
            "- Fill telecom data rows below.",
            "- Keep header names for best auto-mapping.",
            "- Subscription dates: YYYY-MM-DD. Costs: numeric.",
        ]
        for i, line in enumerate(instruction, start=1):
            tmpl.cell(row=i, column=1, value=line)

        headers = [
            "id","providers","sim_number","pin_code","puk_code","owner_name","company","post_activity","subscription_type","subscription_cost","subscription_date","phone_name","ram","storage","imei"
        ]
        header_row = 6
        for col_idx, h in enumerate(headers, start=1):
            c = tmpl.cell(row=header_row, column=col_idx, value=h)
            c.font = Font(bold=True)
            c.fill = PatternFill(start_color="FFDCE6F1", end_color="FFDCE6F1", fill_type="solid")
            tmpl.column_dimensions[get_column_letter(col_idx)].width = max(12, len(h) + 4)

        sample = ["", "TelcoX", "1234567890", "", "", "John Doe", "Acme", "active", "monthly", 15, "2025-01-01", "", "", ""]
        for col_idx, val in enumerate(sample, start=1):
            tmpl.cell(row=header_row + 1, column=col_idx, value=val)
        tmpl.freeze_panes = tmpl["A7"]

        ws = wb.create_sheet(title="Data")
        for col_idx, h in enumerate(headers, start=1):
            c = ws.cell(row=1, column=col_idx, value=h)
            c.font = Font(bold=True)
            c.fill = PatternFill(start_color="FFF2F2F2", end_color="FFF2F2F2", fill_type="solid")
            ws.column_dimensions[get_column_letter(col_idx)].width = max(12, len(h) + 4)

        for row_idx, r in enumerate(telecom_store.values(), start=2):
            ws.append([
                r.id, r.providers or r.provider, r.sim_number, r.pin_code, r.puk_code, r.owner_name, r.company, r.post_activity,
                r.subscription_type or r.plan_type, r.subscription_cost or r.monthly_cost, r.subscription_date,
                r.phone_name, r.ram, r.storage, r.imei
            ])

        stream = io.BytesIO()
        wb.save(stream)
        stream.seek(0)
        return StreamingResponse(stream, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": "attachment; filename=telecom_template.xlsx"})

    output = io.StringIO()
    fieldnames = [
        "id","providers","sim_number","pin_code","puk_code","owner_name","company","post_activity","subscription_type","subscription_cost","subscription_date","phone_name","ram","storage","imei"
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for r in telecom_store.values():
        writer.writerow({
            "id": r.id, "providers": r.providers, "sim_number": r.sim_number, "pin_code": r.pin_code, "puk_code": r.puk_code,
            "owner_name": r.owner_name, "company": r.company, "post_activity": r.post_activity,
            "subscription_type": r.subscription_type, "subscription_cost": r.subscription_cost, "subscription_date": r.subscription_date,
            "phone_name": r.phone_name, "ram": r.ram, "storage": r.storage, "imei": r.imei,
        })
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=telecom.csv"})

# Finance - Invoice PDF export
@router.post("/finance/invoices/pdf")
async def generate_invoice_pdf(
    invoice: Dict[str, Any],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.FINANCE, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    y = height - 50
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, y, "INVOICE")
    y -= 30
    c.setFont("Helvetica", 10)
    # Header fields
    company = str(invoice.get("company", ""))
    client = str(invoice.get("client", ""))
    number = str(invoice.get("number", ""))
    date = str(invoice.get("date", ""))
    c.drawString(50, y, f"Company: {company}")
    y -= 14
    c.drawString(50, y, f"Client: {client}")
    y -= 14
    c.drawString(50, y, f"Invoice #: {number}")
    y -= 14
    c.drawString(50, y, f"Date: {date}")
    y -= 24
    # Table header
    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, y, "Description")
    c.drawString(350, y, "Qty")
    c.drawString(400, y, "Price")
    c.drawString(460, y, "Total")
    y -= 12
    c.line(50, y, 550, y)
    y -= 12
    c.setFont("Helvetica", 10)
    total = 0.0
    for item in invoice.get("items", [])[:30]:
        desc = str(item.get("description", ""))
        qty = float(item.get("qty", 0) or 0)
        price = float(item.get("price", 0) or 0)
        line_total = qty * price
        total += line_total
        c.drawString(50, y, desc[:60])
        c.drawRightString(385, y, f"{qty:.2f}")
        c.drawRightString(445, y, f"{price:.2f}")
        c.drawRightString(545, y, f"{line_total:.2f}")
        y -= 14
        if y < 80:
            c.showPage(); y = height - 50
    y -= 10
    c.line(400, y, 550, y)
    y -= 16
    c.setFont("Helvetica-Bold", 12)
    c.drawRightString(545, y, f"Total: {total:.2f}")
    y -= 24
    c.setFont("Helvetica", 10)
    notes = str(invoice.get("notes", ""))
    if notes:
        c.drawString(50, y, f"Notes: {notes[:80]}")
    c.showPage()
    c.save()
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf", headers={"Content-Disposition": "attachment; filename=invoice.pdf"})

# Projects Endpoints
@router.get("/projects", response_model=List[Project])
async def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List projects"""
    if not check_permission(current_user, Module.PROJECTS, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    # Users can only see assigned projects
    if current_user.role != "admin" and not current_user.is_superuser:
        return [p for p in projects_store.values() if p.assigned_to == current_user.id]
    
    return list(projects_store.values())

@router.post("/projects", response_model=Project)
async def create_project(
    project: Project,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create project"""
    if not check_permission(current_user, Module.PROJECTS, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    project_id = max(projects_store.keys(), default=0) + 1
    project.id = project_id
    projects_store[project_id] = project
    return project

# Tasks Endpoints
@router.get("/tasks", response_model=List[Task])
async def list_tasks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.PROJECTS, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    return list(tasks_store.values())

@router.post("/tasks", response_model=Task)
async def create_task(
    task: Task,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.PROJECTS, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    task_id = max(tasks_store.keys(), default=0) + 1
    task.id = task_id
    tasks_store[task_id] = task
    return task

@router.put("/tasks/{task_id}", response_model=Task)
async def update_task(
    task_id: int,
    task: Task,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.PROJECTS, Permission.EDIT):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    if task_id not in tasks_store:
        raise HTTPException(status_code=404, detail="Task not found")
    task.id = task_id
    tasks_store[task_id] = task
    return task

@router.delete("/tasks/{task_id}")
async def delete_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not check_permission(current_user, Module.PROJECTS, Permission.DELETE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    if task_id not in tasks_store:
        raise HTTPException(status_code=404, detail="Task not found")
    del tasks_store[task_id]
    return {"message": "Deleted"}

# Finance Endpoints
@router.get("/finance", response_model=List[FinanceRecord])
async def list_finance(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List finance records"""
    if not check_permission(current_user, Module.FINANCE, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    return list(finance_store.values())

@router.post("/finance", response_model=FinanceRecord)
async def create_finance(
    record: FinanceRecord,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create finance record"""
    if not check_permission(current_user, Module.FINANCE, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    record_id = max(finance_store.keys(), default=0) + 1
    record.id = record_id
    finance_store[record_id] = record
    return record

# Budget Calculation Endpoint
@router.get("/budget/calculate")
async def calculate_budget(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Calculate budget for IT Assets and Telecom with DeepSeek AI insights"""
    if not check_permission(current_user, Module.FINANCE, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    # Calculate IT Assets Budget
    it_assets_total = 0.0
    it_assets_by_type: Dict[str, float] = {}
    it_assets_by_company: Dict[str, float] = {}
    it_assets_count = 0
    
    for asset in it_assets_store.values():
        price = asset.purchase_price or 0.0
        if price > 0:
            it_assets_total += price
            it_assets_count += 1
            
            # By type
            asset_type = asset.type or "Unknown"
            it_assets_by_type[asset_type] = it_assets_by_type.get(asset_type, 0.0) + price
            
            # By company
            company = asset.company or "Unknown"
            it_assets_by_company[company] = it_assets_by_company.get(company, 0.0) + price
    
    # Calculate Telecom Budget
    telecom_total_monthly = 0.0
    telecom_total_annual = 0.0
    telecom_by_provider: Dict[str, Dict[str, float]] = {}  # provider -> {monthly, annual}
    telecom_by_company: Dict[str, Dict[str, float]] = {}  # company -> {monthly, annual}
    telecom_count = 0
    
    # Collect all telecom records first
    telecom_records = [t for t in telecom_store.values() if (t.subscription_cost or t.monthly_cost or 0.0) > 0]
    
    # Batch detect billing periods (with fallback for speed)
    for telecom in telecom_records:
        cost = telecom.subscription_cost or telecom.monthly_cost or 0.0
        if cost > 0:
            telecom_count += 1
            
            # Detect billing period (optimized - no AI call for speed)
            subscription_type = telecom.subscription_type or telecom.plan_type or ""
            
            # Quick keyword check only - no AI calls for performance
            sub_lower = subscription_type.lower() if subscription_type else ""
            if any(word in sub_lower for word in ["annual", "yearly", "year", "annually"]):
                billing_period = "annual"
            elif any(word in sub_lower for word in ["monthly", "month", "mo", "per month"]):
                billing_period = "monthly"
            else:
                # Default to monthly for speed (no AI call)
                billing_period = "monthly"
            
            # Calculate annual cost
            if billing_period == "monthly":
                annual_cost = cost * 12
                monthly_cost = cost
            else:  # annual
                annual_cost = cost
                monthly_cost = cost / 12
            
            telecom_total_monthly += monthly_cost
            telecom_total_annual += annual_cost
            
            # By provider
            provider = telecom.providers or telecom.provider or "Unknown"
            if provider not in telecom_by_provider:
                telecom_by_provider[provider] = {"monthly": 0.0, "annual": 0.0}
            telecom_by_provider[provider]["monthly"] += monthly_cost
            telecom_by_provider[provider]["annual"] += annual_cost
            
            # By company
            company = telecom.company or "Unknown"
            if company not in telecom_by_company:
                telecom_by_company[company] = {"monthly": 0.0, "annual": 0.0}
            telecom_by_company[company]["monthly"] += monthly_cost
            telecom_by_company[company]["annual"] += annual_cost
    
    # Prepare data for AI insights
    # Calculate total budget early so we can reference it in AI fallback messages
    total_budget = it_assets_total + telecom_total_annual

    it_assets_data = {
        "total": it_assets_total,
        "by_type": it_assets_by_type,
        "by_company": it_assets_by_company,
        "count": it_assets_count
    }
    
    telecom_data = {
        "total_monthly": telecom_total_monthly,
        "total_annual": telecom_total_annual,
        "by_provider": telecom_by_provider,
        "by_company": telecom_by_company,
        "count": telecom_count
    }
    
    # Generate AI insights (optional - skip for speed if API key not configured)
    insights = f"Total combined budget: ${total_budget:,.2f}"
    # Only generate AI insights if API key is configured and not default
    try:
        if deepseek_service.api_key and deepseek_service.api_key != "your-deepseek-api-key" and deepseek_service.api_key.strip():
            # Generate insights in background (non-blocking)
            insights = await deepseek_service.generate_budget_insights(it_assets_data, telecom_data)
    except Exception:
        # Fallback to simple message if AI fails
        insights = f"Budget calculation completed. Total: ${total_budget:,.2f}"
    
    # Calculate total budget
    total_budget = it_assets_total + telecom_total_annual
    
    return {
        "it_assets": {
            "total": round(it_assets_total, 2),
            "by_type": {k: round(v, 2) for k, v in it_assets_by_type.items()},
            "by_company": {k: round(v, 2) for k, v in it_assets_by_company.items()},
            "count": it_assets_count
        },
        "telecom": {
            "total_monthly": round(telecom_total_monthly, 2),
            "total_annual": round(telecom_total_annual, 2),
            "by_provider": {
                k: {
                    "monthly": round(v["monthly"], 2),
                    "annual": round(v["annual"], 2)
                }
                for k, v in telecom_by_provider.items()
            },
            "by_company": {
                k: {
                    "monthly": round(v["monthly"], 2),
                    "annual": round(v["annual"], 2)
                }
                for k, v in telecom_by_company.items()
            },
            "count": telecom_count
        },
        "total_budget": round(total_budget, 2),
        "insights": insights
    }


