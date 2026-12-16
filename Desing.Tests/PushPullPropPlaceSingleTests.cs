using Desing.Repositories.RepositoryCommun;
using Desing.Repositories.Repository_Desing_2.Atk60;
using System;
using System.Collections.Generic;
using System.Linq;
using Xunit;

namespace Desing.Tests
{
    public class PushPullPropPlaceSingleTests
    {
        [Fact]
        public void H270_AlineaEnPlanta_CuerpoYBase()
        {
            var items = new List<Atk60ElementPaintItem>();

            PushPullProp.PlaceSingle(items, "W1", 100d, 0d, 200d, 0d, 0d, 1d, 2700d);

            Assert.Equal(4, items.Count);
            Assert.Contains(items, p => p.ImportPath.IndexOf("Inf", StringComparison.OrdinalIgnoreCase) >= 0);

            var x0 = items[0].X;
            var z0 = items[0].Z;
            Assert.All(items, p =>
            {
                Assert.InRange(Math.Abs(p.X - x0), 0d, 1e-6);
                Assert.InRange(Math.Abs(p.Z - z0), 0d, 1e-6);
            });
        }

        [Fact]
        public void H270_DesfaseVertical_SeAplicaATodoElPuntal()
        {
            var items = new List<Atk60ElementPaintItem>();

            PushPullProp.PlaceSingle(items, "W1", 100d, 0d, 200d, 0d, 0d, 1d, 2700d);

            var upper = items.Where(p => p.ImportPath.IndexOf("Inf", StringComparison.OrdinalIgnoreCase) < 0).ToList();
            var lower = items.Where(p => p.ImportPath.IndexOf("Inf", StringComparison.OrdinalIgnoreCase) >= 0).ToList();

            Assert.NotEmpty(upper);
            Assert.NotEmpty(lower);
            Assert.All(upper, p => Assert.InRange(Math.Abs(p.Y + 82d), 0d, 1e-6));
            Assert.All(lower, p => Assert.InRange(Math.Abs(p.Y + 82d), 0d, 1e-6));
        }

        [Fact]
        public void AlturaMenorA2m_NoInsertaPuntal()
        {
            var items = new List<Atk60ElementPaintItem>();

            PushPullProp.PlaceSingle(items, "W1", 100d, 0d, 200d, 0d, 0d, 1d, 1999d);

            Assert.Empty(items);
        }

        [Fact]
        public void PlaceAlongWall_H270_AlineaBaseYTramoEnPlanta()
        {
            var items = new List<Atk60ElementPaintItem>
            {
                new Atk60ElementPaintItem
                {
                    IdWall = "W1",
                    ElementType = "Panel",
                    PieceWidthMm = 2700d,
                    LocalAlongMm = 0d
                }
            };

            var wall = new Desing2FormworkWallDto
            {
                Id = "W1",
                WallId = "W1",
                Attributes = new AttributesList
                {
                    _DataHeight = 2.7d,
                    _Datalong = 2.7d,
                    _DataWith = 0.3d,
                    _CHeckPropOutside = true,
                    _CHeckPropInside = false,
                    _CHeckPropOutsideInf = true,
                    _CHeckPropInsideInf = false
                }
            };

            var anchor = new Atk60WallPaintAnchor
            {
                IdWall = "W1",
                X = 0d,
                Y = 0d,
                Z = 0d,
                RotY = 0d,
                NormalX = 0d,
                NormalZ = 1d,
                FaceSign = 1d
            };

            PushPullProp.PlaceAlongWall(items, wall, anchor);

            var props = items
                .Where(p => string.Equals(p.ElementType, "Union", StringComparison.OrdinalIgnoreCase)
                    && (string.Equals(p.Color, "prop", StringComparison.OrdinalIgnoreCase)
                        || string.Equals(p.Color, "prop-inner", StringComparison.OrdinalIgnoreCase)))
                .ToList();

            Assert.NotEmpty(props);
            foreach (var station in props.GroupBy(p => p.LocalAlongMm))
            {
                var x0 = station.First().X;
                var y0 = station.First().Y;
                var z0 = station.First().Z;
                Assert.All(station, p =>
                {
                    Assert.InRange(Math.Abs(p.X - x0), 0d, 1e-6);
                    Assert.InRange(Math.Abs(p.Y - y0), 0d, 1e-6);
                    Assert.InRange(Math.Abs(p.Z - z0), 0d, 1e-6);
                });
            }
        }
    }
}
