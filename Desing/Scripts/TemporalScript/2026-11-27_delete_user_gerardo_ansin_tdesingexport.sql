-- Solo en db_a197cd_tdesingexport (EXTERNAL). No tocar develop ni producción.
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

DECLARE @id NVARCHAR(128) = N'7c4da86e-a331-4066-ba2c-6d275fa0d10f';
DECLARE @u  NVARCHAR(256) = N'gerardo.ansin@atenko.com.uy';
DECLARE @by NVARCHAR(128) = (SELECT Id FROM dbo.AspNetUsers WHERE UserName = N'juan.godoy@vscad.com');

IF @by IS NULL
BEGIN
  RAISERROR(N'No está juan.godoy@vscad.com para reasignar auditoría.', 16, 1);
  RETURN;
END;

IF NOT EXISTS (SELECT 1 FROM dbo.AspNetUsers WHERE Id = @id AND UserName = @u)
BEGIN
  PRINT N'Ya no existe ' + @u;
  RETURN;
END;

BEGIN TRAN;

-- 1) Reasignar columnas de auditoría / FK que no son "propiedad" del usuario
DECLARE @sql NVARCHAR(MAX) = N'';
SELECT @sql = @sql + N'UPDATE dbo.' + QUOTENAME(OBJECT_NAME(fk.parent_object_id))
  + N' SET ' + QUOTENAME(COL_NAME(fc.parent_object_id, fc.parent_column_id)) + N' = @by'
  + N' WHERE ' + QUOTENAME(COL_NAME(fc.parent_object_id, fc.parent_column_id)) + N' = @id;'
  + CHAR(10)
FROM sys.foreign_keys fk
JOIN sys.foreign_key_columns fc ON fc.constraint_object_id = fk.object_id
WHERE OBJECT_NAME(fk.referenced_object_id) = N'AspNetUsers'
  AND COL_NAME(fc.parent_object_id, fc.parent_column_id) NOT IN (
    N'LinkAspNetUsers', N'LinAspNetUsert', N'LinUser', N'UserId'
  );

EXEC sys.sp_executesql @sql, N'@id NVARCHAR(128), @by NVARCHAR(128)', @id = @id, @by = @by;
PRINT N'Auditoría reasignada a juan.godoy@vscad.com.';

-- 2) Borrar filas propias del usuario
DELETE FROM dbo.TSql_RolesFuntionUser WHERE LinAspNetUsers = @id;
PRINT N'TSql_RolesFuntionUser: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_UserRole WHERE LinkAspNetUsers = @id;
PRINT N'TSql_UserRole: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_AiUserSettings WHERE LinkAspNetUsers = @id;
PRINT N'TSql_AiUserSettings: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_AiCommandUserPhrase WHERE LinkAspNetUsers = @id;
PRINT N'TSql_AiCommandUserPhrase: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_AiCommandUser WHERE LinkAspNetUsers = @id;
PRINT N'TSql_AiCommandUser: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_DefaultDesign WHERE LinkAspNetUsers = @id;
PRINT N'TSql_DefaultDesign: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_DesignCamera WHERE LinUser = @id;
PRINT N'TSql_DesignCamera: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_PluginDeviceAuth WHERE LinAspNetUsert = @id;
PRINT N'TSql_PluginDeviceAuth: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.TSql_UserBranch WHERE LinUser = @id;
PRINT N'TSql_UserBranch: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.AspNetUserRoles WHERE UserId = @id;
DELETE FROM dbo.AspNetUserClaims WHERE UserId = @id;
DELETE FROM dbo.AspNetUserLogins WHERE UserId = @id;

DELETE FROM dbo.TSql_Employee WHERE LinAspNetUsert = @id;
PRINT N'TSql_Employee: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

DELETE FROM dbo.AspNetUsers WHERE Id = @id;
PRINT N'AspNetUsers: ' + CAST(@@ROWCOUNT AS NVARCHAR(10));

COMMIT;
PRINT N'OK — eliminado ' + @u + N' de db_a197cd_tdesingexport.';
